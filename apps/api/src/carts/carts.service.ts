import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import {  UpdateCartItemDto } from './dto/update-cart-item.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DeliveryZonesService } from '../delivery-zones/delivery-zones.service';
import { StorageService } from '../uploads/storage.service';

export type QuoteProblem = { itemId:string; reason:'unavailable'|'stock'; available?:number };

// A cart line with what the cart drawer and checkout show: the product with its
// vendor and thumbnail, and the chosen variant.
const LINE_INCLUDE = {
  product:{
    include:{
      vendor:{select:{id:true, name:true, slug:true, city:true}},
      images:{orderBy:[{position:'asc' as const}, {createdAt:'asc' as const}], take:1},
    },
  },
  variant:true,
};

@Injectable()
export class CartsService {
  constructor(
    private readonly prisma:PrismaService,
    private readonly deliveryZones:DeliveryZonesService,
    private readonly storage:StorageService,
  ){}

  async getCart(userId:string){
    const cart = await this.prisma.cart.findUnique({
      where:{userId},
      include:{items:{include:LINE_INCLUDE, orderBy:{createdAt:'asc'}}},
    });
    const items = await Promise.all((cart?.items ?? []).map(async (item)=>({
      ...item,
      product:{
        ...item.product,
        images:await Promise.all(item.product.images.map(async (image)=>({
          ...image,
          url:await this.storage.displayUrl(image.key),
        }))),
      },
    })));
    // same item type either way, so callers never meet a never[]
    return cart ? {...cart, items} : {userId, items};
  }

  // What checkout will charge, before it charges it: the cart split into one
  // group per vendor, each priced against the chosen address with the same
  // resolver checkout uses. A vendor that does not deliver there is reported
  // rather than thrown, so the page can say which shipment is the problem.
  // Prices are read live, so the quote is only a preview - POST /orders
  // recomputes everything inside its transaction.
  async quote(userId:string, addressId?:string){
    const cart = await this.getCart(userId);

    const address = addressId
      ? await this.prisma.address.findFirst({where:{id:addressId, userId}})
      : await this.prisma.address.findFirst({where:{userId}, orderBy:[{isDefault:'desc'}, {createdAt:'asc'}]});
    if(addressId && !address) throw new NotFoundException(`Address with ID ${addressId} not found`);

    type Line = (typeof cart.items)[number];
    const byVendor = new Map<string, Line[]>();
    for(const item of cart.items){
      const lines = byVendor.get(item.product.vendorId) ?? [];
      lines.push(item);
      byVendor.set(item.product.vendorId, lines);
    }

    const groups:{
      vendor:Line['product']['vendor'];
      items:Line[];
      subtotal:number;
      delivery:Awaited<ReturnType<DeliveryZonesService['resolve']>>;
      deliverable:boolean|null;
      problems:QuoteProblem[];
    }[] = [];
    for(const [vendorId, items] of byVendor){
      const subtotal = items.reduce((sum, item)=>sum + (item.variant?.price ?? item.product.price) * item.quantity, 0);
      const problems = items.flatMap((item):QuoteProblem[]=>{
        const available = item.variant ? item.variant.stock : item.product.stock;
        if(!item.product.isActive || (item.variant && !item.variant.isActive)) return [{itemId:item.id, reason:'unavailable'}];
        if(available < item.quantity) return [{itemId:item.id, reason:'stock', available}];
        return [];
      });

      const delivery = address
        ? await this.deliveryZones.resolve(vendorId, {country:address.country, state:address.state, city:address.city}, subtotal)
        : null;

      groups.push({
        vendor:items[0].product.vendor,
        items,
        subtotal,
        delivery,
        // unknown until there is an address to price against
        deliverable:address ? delivery !== null : null,
        problems,
      });
    }

    const billable = groups.filter((group)=>group.deliverable !== false);
    const itemsTotal = billable.reduce((sum, group)=>sum + group.subtotal, 0);
    const deliveryTotal = billable.reduce((sum, group)=>sum + (group.delivery?.fee ?? 0), 0);

    return {
      address,
      groups,
      itemCount:cart.items.reduce((sum, item)=>sum + item.quantity, 0),
      itemsTotal,
      deliveryTotal,
      total:itemsTotal + deliveryTotal,
      // checkout refuses the whole cart while any of these is true
      canCheckout:Boolean(address) && groups.length > 0
        && groups.every((group)=>group.deliverable === true && group.problems.length === 0),
    };
  }

  private async resolveLine(productId:string, variantId?:string){
    const product = await this.prisma.product.findUnique({
      where:{id:productId},
      include:{variants:{where:{isActive:true}, select:{id:true}}},
    });
    if(!product) throw new NotFoundException(`Product with ID ${productId} not found`);
    if(!product.isActive) throw new BadRequestException(`Product "${product.name}" is not available`);

    if(!variantId){
      if(product.variants.length){
        throw new BadRequestException(
          `Product "${product.name}" is sold by variant; choose one of its ${product.variants.length} options`,
        );
      }
      return {product, variant:null};
    }

    const variant = await this.prisma.productVariant.findUnique({where:{id:variantId}});
    if(!variant) throw new NotFoundException(`Variant with ID ${variantId} not found`);
   if(variant.productId !== product.id){
      throw new BadRequestException('That variant does not belong to that product');
    }
    if(!variant.isActive){
      throw new BadRequestException(`Variant "${variant.name}" is not available`);
    }

    return {product, variant};
  }

  async addItem(userId:string,addCartItemDto:AddCartItemDto){
    const {product, variant} = await this.resolveLine(
      addCartItemDto.productId,
      addCartItemDto.variantId,
    );

    const cart = await this.prisma.cart.upsert({
      where:{userId},
      update:{},
      create:{userId},
    });

    const existing = await this.prisma.cartItem.findFirst({
      where:{cartId:cart.id, productId:product.id, variantId:variant?.id ?? null},
    });

    if(existing){
      return this.prisma.cartItem.update({
        where:{id:existing.id},
        data:{quantity:{increment:addCartItemDto.quantity}},
        include:{product:true, variant:true},
      });
    }

    return this.prisma.cartItem.create({
      data:{
        cartId:cart.id,
        productId:product.id,
        variantId:variant?.id ?? null,
        quantity:addCartItemDto.quantity,
      },
      include:{product:true, variant:true},
    });
  }

  private async findOwnItem(userId:string, itemId:string){
    const cart = await this.prisma.cart.findUnique({where:{userId}});
    if(!cart) throw new NotFoundException(`Your cart is empty`);

    const item = await this.prisma.cartItem.findFirst({
      where:{id:itemId, cartId:cart.id},
    });
    if(!item) throw new NotFoundException(`Item ${itemId} is not in your cart`);

    return item;
  }

  async updateItem(userId:string, itemId:string, updateCartItemDto:UpdateCartItemDto){
    const item = await this.findOwnItem(userId, itemId);

    return this.prisma.cartItem.update({
      where:{id:item.id},
      data:{quantity:updateCartItemDto.quantity},
      include:{product:true, variant:true},
    });
  }

  async removeItem(userId:string, itemId:string){
    const item = await this.findOwnItem(userId, itemId);

    return this.prisma.cartItem.delete({where:{id:item.id}});
  }

  async clearCart(userId:string){
    const cart = await this.prisma.cart.findUnique({where:{userId}});
    if(!cart) return;
    await this.prisma.cartItem.deleteMany({where:{cartId:cart.id}});
  }
}
