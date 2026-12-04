import { Logger } from '@nestjs/common';
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job, UnrecoverableError } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import {
    EmailJob,
    OrderConfirmationPayload,
    OrderStatusChangedPayload,
    QUEUE_EMAIL,
    VendorApprovedPayload,
    VendorNewOrderPayload,
} from './queue-names';

@Processor(QUEUE_EMAIL)
export class EmailProcessor extends WorkerHost {
    private readonly logger = new Logger(EmailProcessor.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly mail: MailService,
    ) {
        super();
    }

    async process(job: Job): Promise<void> {
        switch (job.name) {
            case EmailJob.OrderConfirmation:
                return this.orderConfirmation(job.data as OrderConfirmationPayload);
            case EmailJob.VendorNewOrder:
                return this.vendorNewOrder(job.data as VendorNewOrderPayload);
            case EmailJob.OrderStatusChanged:
                return this.orderStatusChanged(job.data as OrderStatusChangedPayload);
            case EmailJob.VendorApproved:
                return this.vendorApproved(job.data as VendorApprovedPayload);
            default:
                throw new UnrecoverableError(`Unknown email job: ${job.name}`);
        }
    }
   private async orderConfirmation(payload: OrderConfirmationPayload) {
        const order = await this.prisma.order.findUnique({
            where: { id: payload.orderId },
            include: { buyer: { select: { email: true, name: true } }, items: true },
        });

          if (!order) {
            throw new UnrecoverableError(`Order ${payload.orderId} no longer exists`);
        }

        await this.mail.send({
            to: order.buyer.email,
            subject: `Your Nuvita order is confirmed`,
            html: this.mail.renderOrderConfirmation({
                name: order.buyer.name,
                orderId: order.id,
                itemsTotal: order.itemsTotal,
                deliveryTotal: order.deliveryTotal,
                total: order.total,
                lines: order.items.map((item) => ({
                    name: item.variantName ? `${item.productName} (${item.variantName})` : item.productName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                })),
            }),
        });
    }

    private async vendorNewOrder(payload: VendorNewOrderPayload) {
        const vendorOrder = await this.prisma.vendorOrder.findUnique({
            where: { id: payload.vendorOrderId },
            include: {
                items: true,
                vendor: { select: { name: true, owner: { select: { email: true, name: true } } } },
            },
        });

        if (!vendorOrder) {
            throw new UnrecoverableError(`Vendor order ${payload.vendorOrderId} no longer exists`);
        }

        await this.mail.send({
            to: vendorOrder.vendor.owner.email,
            subject: `New order for ${vendorOrder.vendor.name}`,
            html: this.mail.renderVendorNewOrder({
                name: vendorOrder.vendor.owner.name,
                vendorName: vendorOrder.vendor.name,
                vendorOrderId: vendorOrder.id,
                subtotal: vendorOrder.subtotal,
                deliveryFee: vendorOrder.deliveryFee,
                lines: vendorOrder.items.map((item) => ({
                    name: item.variantName ? `${item.productName} (${item.variantName})` : item.productName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                })),
            }),
        });
    }

    private async orderStatusChanged(payload: OrderStatusChangedPayload) {
        const buyer = await this.prisma.user.findUnique({
            where: { id: payload.buyerId },
            select: { email: true, name: true },
        });

        if (!buyer) {
            throw new UnrecoverableError(`Buyer ${payload.buyerId} no longer exists`);
        }

        await this.mail.send({
            to: buyer.email,
            subject: `Your order from ${payload.vendorName} is ${payload.status.toLowerCase()}`,
            html: this.mail.renderOrderStatus({
                name: buyer.name,
                orderId: payload.orderId,
                vendorName: payload.vendorName,
                status: payload.status,
            }),
        });
    }

    private async vendorApproved(payload: VendorApprovedPayload) {
        const owner = await this.prisma.user.findUnique({
            where: { id: payload.ownerId },
            select: { email: true, name: true },
        });

        if (!owner) {
            throw new UnrecoverableError(`Owner ${payload.ownerId} no longer exists`);
        }

        await this.mail.send({
            to: owner.email,
            subject: `${payload.vendorName} is approved and live`,
            html: this.mail.renderVendorApproved({
                name: owner.name,
                vendorName: payload.vendorName,
            }),
        });
    }
}
