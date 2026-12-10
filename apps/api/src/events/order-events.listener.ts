import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailProducer } from '../queues/email.producer';
import { CacheService } from '../cache/cache.service';
import { CacheNamespace } from '../cache/cache-keys';
import { formatMoney } from '../mail/money';
import { DomainEvent } from './domain-events';
import { PayoutsService } from '../payouts/payouts.service';
// `import type` is required here: these appear in @OnEvent-decorated signatures,
// and with emitDecoratorMetadata TypeScript would otherwise emit a runtime
// reference to an interface that does not exist once compiled.
import type {
    OrderCancelledEvent,
    OrderPlacedEvent,
    VendorApprovedEvent,
    VendorOrderStatusChangedEvent,
} from './domain-events';

@Injectable()
export class OrderEventsListener {
    private readonly logger = new Logger(OrderEventsListener.name);

    constructor(
        private readonly notifications: NotificationsService,
        private readonly email: EmailProducer,
        private readonly cache: CacheService,
        private readonly payouts: PayoutsService,
    ) {}

    // Listeners are async and NOT awaited by the emitter, so a slow or broken
    // listener cannot delay or fail the request that emitted the event. The flip
    // side is that nothing else will report their errors, so each one catches its
    // own and logs rather than producing an unhandled rejection.
    private async guard(label: string, fn: () => Promise<unknown>) {
        try {
            await fn();
        } catch (error) {
            this.logger.error(`${label} failed: ${(error as Error).message}`);
        }
    }

    @OnEvent(DomainEvent.OrderPlaced)
    async onOrderPlaced(event: OrderPlacedEvent) {
        await this.guard('order.placed notifications', async () => {
            await this.notifications.createMany([
                {
                    userId: event.buyerId,
                    type: 'ORDER_PLACED',
                    title: 'Order confirmed',
                    body: `Your order of ${formatMoney(event.total)} is confirmed.`,
                    data: { orderId: event.orderId },
                },
                // one per vendor owner - each sees only their own part
                ...event.vendorOrders.map((vendorOrder) => ({
                    userId: vendorOrder.vendorOwnerId,
                    type: 'VENDOR_ORDER_PLACED' as const,
                    title: 'New order to fulfil',
                    body: `${vendorOrder.itemCount} item(s), ${formatMoney(vendorOrder.subtotal)}.`,
                    data: {
                        orderId: event.orderId,
                        vendorOrderId: vendorOrder.vendorOrderId,
                        vendorId: vendorOrder.vendorId,
                    },
                })),
            ]);
        });

        await this.guard('order.placed emails', async () => {
            await this.email.orderConfirmation({ orderId: event.orderId, buyerId: event.buyerId });
            for (const vendorOrder of event.vendorOrders) {
                await this.email.vendorNewOrder({
                    vendorOrderId: vendorOrder.vendorOrderId,
                    vendorOwnerId: vendorOrder.vendorOwnerId,
                });
            }
        });

        // stock moved, so cached product pages are stale
        await this.guard('order.placed cache', () => this.cache.invalidate(CacheNamespace.Products));
    }

    @OnEvent(DomainEvent.OrderCancelled)
    async onOrderCancelled(event: OrderCancelledEvent) {
        await this.guard('order.cancelled notifications', async () => {
            await this.notifications.createMany([
                {
                    userId: event.buyerId,
                    type: 'ORDER_CANCELLED',
                    title: 'Order cancelled',
                    body: 'Your order was cancelled and the items returned to stock.',
                    data: { orderId: event.orderId },
                },
                ...event.vendorOwnerIds.map((ownerId) => ({
                    userId: ownerId,
                    type: 'ORDER_CANCELLED' as const,
                    title: 'Order cancelled',
                    body: 'A buyer cancelled an order before you accepted it.',
                    data: { orderId: event.orderId },
                })),
            ]);
        });

        // the restock changed stock levels
        await this.guard('order.cancelled cache', () =>
            this.cache.invalidate(CacheNamespace.Products),
        );
    }

    @OnEvent(DomainEvent.VendorOrderStatusChanged)
    async onVendorOrderStatusChanged(event: VendorOrderStatusChangedEvent) {
        // delivery is what makes a vendor's share due: fix the commission and
        // queue the transfer to their Stripe account
        if (event.to === 'DELIVERED') {
            await this.guard('vendor_order.delivered payout', () => this.payouts.settle(event.vendorOrderId));
        }

        await this.guard('vendor-order.status notification', () =>
            this.notifications.create({
                userId: event.buyerId,
                type: 'VENDOR_ORDER_STATUS',
                title: `Order ${event.to.toLowerCase()}`,
                body: `Your items from ${event.vendorName} are now ${event.to.toLowerCase()}.`,
                data: {
                    orderId: event.orderId,
                    vendorOrderId: event.vendorOrderId,
                    status: event.to,
                },
            }),
        );

        await this.guard('vendor-order.status email', () =>
            this.email.orderStatusChanged({
                orderId: event.orderId,
                vendorOrderId: event.vendorOrderId,
                buyerId: event.buyerId,
                vendorName: event.vendorName,
                status: event.to,
            }),
        );
    }

    @OnEvent(DomainEvent.VendorApproved)
    async onVendorApproved(event: VendorApprovedEvent) {
        await this.guard('vendor.approved notification', () =>
            this.notifications.create({
                userId: event.ownerId,
                type: 'VENDOR_APPROVED',
                title: 'Your storefront is live',
                body: `${event.vendorName} has been approved and is now visible to shoppers.`,
                data: { vendorId: event.vendorId },
            }),
        );

        await this.guard('vendor.approved email', () =>
            this.email.vendorApproved({
                vendorId: event.vendorId,
                ownerId: event.ownerId,
                vendorName: event.vendorName,
            }),
        );

        // approval reveals a vendor and its products to the public listings
        await this.guard('vendor.approved cache', async () => {
            await this.cache.invalidate(CacheNamespace.Vendors);
            await this.cache.invalidate(CacheNamespace.Products);
        });
    }
}
