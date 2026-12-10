import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { VendorOrderStatus } from '../../generated/prisma/enums';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainEvent, OrderCancelledEvent, OrderPlacedEvent, VendorOrderStatusChangedEvent } from '../events/domain-events';

@Injectable()
export class OrdersService {
  constructor (
    private readonly prisma:PrismaService,
    private readonly deliveryZones:DeliveryZonesService,
    private readonly events:EventEmitter2,
  ){}
  async create(buyerId:string, createOrderDto:CreateOrderDto) {

    const order = await this.prisma.$transaction(async (tx)=>{
      const cart = await tx.cart.findUnique({
        where:{userId:buyerId},
        include:{items:{include:{product:true, variant:true}}},
      })
      if(!cart || cart.items.length === 0) throw new BadRequestException(`Your cart is empty`)

      const address = await tx.address.findFirst({
        where:{id:createOrderDto.shippingAddressId, userId:buyerId},
      });
      if(!address){
        throw new NotFoundException(
          `Address with ID ${createOrderDto.shippingAddressId} not found`,
        );
      }

      const itemsData = cart.items.map((cartItem)=>{
        const product = cartItem.product;
        const variant = cartItem.variant;

        if(!product.isActive){
          throw new BadRequestException(`Product ${product.name} is no longer available`);
        }
        if(variant && !variant.isActive){
          throw new BadRequestException(
            `${product.name} (${variant.name}) is no longer available`,
          );
        }

        return{
          productId:product.id,
          vendorId:product.vendorId,
          variantId:variant?.id ?? null,
          productName:product.name,
          variantName:variant?.name ?? null,
          quantity: cartItem.quantity,
          unitPrice: variant?.price ?? product.price,
        }
      });

      for (const item of itemsData){
        if(item.variantId){
          const result = await tx.productVariant.updateMany({
            where:{id:item.variantId, stock:{gte:item.quantity}},
            data:{stock:{decrement:item.quantity}}
          });
          if(result.count === 0){
            throw new ConflictException(
              `Not enough stock for "${item.productName} (${item.variantName})"`,
            )
          }
        } else {
          const result = await tx.product.updateMany({
            where:{id:item.productId, stock:{gte:item.quantity}},
            data:{stock:{decrement:item.quantity}}
          });
          if(result.count === 0){
            throw new ConflictException(`Not enough stock for "${item.productName}"`)
          }
        }
      }

      // the bestseller sort and the "sold" figures read this; it moves with stock,
      // inside the same transaction, so a rolled-back checkout never counts
      for(const [productId, quantity] of OrdersService.quantityByProduct(itemsData)){
        await tx.product.update({where:{id:productId}, data:{soldCount:{increment:quantity}}});
      }

      // one group per vendor: each fulfils its own part on its own timeline
      const byVendor = new Map<string, typeof itemsData>();
      for(const item of itemsData){
        const group = byVendor.get(item.vendorId) ?? [];
        group.push(item);
        byVendor.set(item.vendorId, group);
      }

      const itemsTotal = itemsData.reduce((sum,i)=>sum + i.unitPrice * i.quantity,0);

      const target = {country:address.country, state:address.state, city:address.city};
      const groups:{vendorId:string; subtotal:number; deliveryFee:number; items:typeof itemsData}[] = [];

      for(const [vendorId, items] of byVendor){
        const subtotal = items.reduce((sum,i)=>sum + i.unitPrice * i.quantity,0);

        // resolved inside the transaction, so the zones priced against here
        // cannot change between quoting and writing
        const delivery = await this.deliveryZones.resolve(vendorId, target, subtotal, tx);
        if(!delivery){
          const vendor = await tx.vendor.findUnique({
            where:{id:vendorId},
            select:{name:true},
          });
          throw new BadRequestException(
            `${vendor?.name ?? 'A vendor'} does not deliver to ${address.city}, ${address.state}`,
          );
        }

        groups.push({vendorId, subtotal, deliveryFee:delivery.fee, items});
      }

      const deliveryTotal = groups.reduce((sum,g)=>sum + g.deliveryFee,0);

      const order = await tx.order.create({
        data:{
          buyerId,
          itemsTotal,
          deliveryTotal,
          total:itemsTotal + deliveryTotal,
          shippingAddressId:address.id,
          // a frozen copy: the address row can be edited or deleted later and
          // this order still shows where it actually went
          shippingSnapshot:{
            label:address.label,
            line1:address.line1,
            line2:address.line2,
            city:address.city,
            state:address.state,
            postalCode:address.postalCode,
            country:address.country,
            phone:address.phone,
          },
        },
      });

      // OrderItem belongs to both the Order and the VendorOrder, so it cannot be
      // nested-created under either alone - the row needs both foreign keys.
      for(const group of groups){
        const vendorOrder = await tx.vendorOrder.create({
          data:{
            orderId:order.id,
            vendorId:group.vendorId,
            subtotal:group.subtotal,
            deliveryFee:group.deliveryFee,
          },
        });

        await tx.orderItem.createMany({
          data:group.items.map((item)=>({
            ...item,
            orderId:order.id,
            vendorOrderId:vendorOrder.id,
          })),
        });
      }

      await tx.cartItem.deleteMany({ where: {cartId:cart.id}});

      return tx.order.findUniqueOrThrow({
        where:{id:order.id},
        include:{items:true, vendorOrders:{include:{items:true, vendor:{select:{ownerId:true}}}}},
      });
    });

    this.events.emit(DomainEvent.OrderPlaced, {
      orderId:order.id,
      buyerId,
      total:order.total,
      itemsTotal:order.itemsTotal,
      deliveryTotal:order.deliveryTotal,
      vendorOrders:order.vendorOrders.map((vendorOrder)=>({
        vendorOrderId:vendorOrder.id,
        vendorId:vendorOrder.vendorId,
        vendorOwnerId:vendorOrder.vendor.ownerId,
        subtotal:vendorOrder.subtotal,
        deliveryFee:vendorOrder.deliveryFee,
        itemCount:vendorOrder.items.length,
      })),
    } satisfies OrderPlacedEvent);

    return order;
  }

  findAllForBuyer(buyerId:string) {
    return this.prisma.order.findMany({
      where:{buyerId},
      include:{items:true, vendorOrders:{include:{items:true}}},
      orderBy:{createdAt:'desc'}});
  }

   findAllForVendor(vendorId:string, status?:VendorOrderStatus){
    return this.prisma.vendorOrder.findMany({
      where:{vendorId, ...(status?{status}:{})},
      include:{
        items:true,
        order:{select:{id:true, status:true, createdAt:true, shippingSnapshot:true}},
      },
      orderBy:{createdAt:'desc'}});
  }

  async findVendorOrder(id:string){
    const vendorOrder = await this.prisma.vendorOrder.findUnique({
      where:{id},
      include:{
        items:true,
        order:{select:{id:true, status:true, createdAt:true, shippingSnapshot:true}},
      },
    });
    if(!vendorOrder) throw new NotFoundException(`Vendor order with ID ${id} not found`);
    return vendorOrder;
  }

  // one write per product even when it appears on several lines (two variants)
  private static quantityByProduct(items:{productId:string; quantity:number}[]){
    const totals = new Map<string, number>();
    for(const item of items){
      totals.set(item.productId, (totals.get(item.productId) ?? 0) + item.quantity);
    }
    return totals;
  }

  private static readonly VENDOR_ORDER_NEXT:Record<VendorOrderStatus, VendorOrderStatus[]> = {
    PENDING:['ACCEPTED','CANCELLED'],
    ACCEPTED:['SHIPPED','CANCELLED'],
    SHIPPED:['DELIVERED'],
    DELIVERED:[],
    CANCELLED:[],
  };

  async updateVendorOrderStatus(id:string, status:VendorOrderStatus){
    const vendorOrder = await this.findVendorOrder(id);

    const allowed = OrdersService.VENDOR_ORDER_NEXT[vendorOrder.status];
    if(!allowed.includes(status)){
      throw new ConflictException(
        allowed.length
          ? `A ${vendorOrder.status} vendor order can only move to ${allowed.join(' or ')}`
          : `A ${vendorOrder.status} vendor order is final`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx)=>{
      const updated = await tx.vendorOrder.update({
        where:{id},
        data:{status},
        include:{items:true,vendor:{select:{name:true}},order:{select:{buyerId:true}},},
      });

      const siblings = await tx.vendorOrder.findMany({
        where:{orderId:vendorOrder.orderId},
        select:{status:true},
      });

      const live = siblings.filter((sibling)=>sibling.status !== 'CANCELLED');

      if(live.length === 0){
        await tx.order.update({
          where:{id:vendorOrder.orderId},
          data:{status:'CANCELLED'},
        });
      } else if(live.every((sibling)=>sibling.status === 'DELIVERED')){
        await tx.order.update({
          where:{id:vendorOrder.orderId},
          data:{status:'DELIVERED'},
        });
      } else if(live.every((sibling)=>sibling.status === 'SHIPPED' || sibling.status === 'DELIVERED')){
        await tx.order.update({
          where:{id:vendorOrder.orderId},
          data:{status:'SHIPPED'},
        });
      }

      return updated;
    });
    this.events.emit(DomainEvent.VendorOrderStatusChanged, {
      orderId:updated.orderId,
      vendorOrderId:updated.id,
      buyerId:updated.order.buyerId,
      vendorId:updated.vendorId,
      vendorName:updated.vendor.name,
      from:vendorOrder.status,
      to:updated.status,
    } satisfies VendorOrderStatusChangedEvent);

    return updated;
  }

  async findOne(id: string) {
    const order = await this.prisma.order.findUnique({
      where:{id},
      include:{items:true, vendorOrders:{include:{items:true}}},
    })
    if(!order)throw new NotFoundException(`Order with ID ${id} not found`);
    return order;
  }

  async updateStatus(id: string, updateOrderStatusDto: UpdateOrderStatusDto) {
    await this.findOne(id);
    if(updateOrderStatusDto.status === 'CANCELLED'){
      throw new BadRequestException('Use the cancel endpoint to cancel an order')
    }
    return this.prisma.order.update({
      where:{id},
      data:{
        ...updateOrderStatusDto
      }
    })
  }

  async cancel(id:string){
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where:{id},
        include: {items:true},
      });
      if(!order) throw new NotFoundException(`Order with ID ${id} not found`);
      if(order.status !== 'PENDING'){
        throw new ConflictException( `Order cannot be cancelled once it is ${order.status}`)
      }

      for (const item of order.items){
        if(item.variantId){
          await tx.productVariant.update({
            where:{id:item.variantId},
            data:{stock:{increment:item.quantity}},
          })
        } else {
          await tx.product.update({
            where:{id:item.productId},
            data:{stock:{increment:item.quantity}},
          })
        }
      }

      for(const [productId, quantity] of OrdersService.quantityByProduct(order.items)){
        await tx.product.update({where:{id:productId}, data:{soldCount:{decrement:quantity}}});
      }

      await tx.vendorOrder.updateMany({
        where:{orderId:id},
        data:{status:'CANCELLED'},
      });

      return tx.order.update({
        where:{id},
        data:{status:'CANCELLED'},
        include:{items:true, vendorOrders:{include:{vendor:{select:{ownerId:true}}}}},
      })
    });

    const vendorOwnerIds = [
      ...new Set(cancelled.vendorOrders.map((vendorOrder)=>vendorOrder.vendor.ownerId)),
    ];

    this.events.emit(DomainEvent.OrderCancelled, {
      orderId:cancelled.id,
      buyerId:cancelled.buyerId,
      vendorOwnerIds,
    } satisfies OrderCancelledEvent);

    return cancelled;


  }

}
