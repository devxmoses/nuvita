import { VendorOrderStatus } from '../../generated/prisma/enums';

// The seam between the domain and the infrastructure.
//
// OrdersService does not know that emails exist, that there is a Redis queue, or
// that anyone is holding a websocket open. It emits a fact that already happened,
// and whatever cares subscribes. That is what keeps checkout testable without a
// Redis container, and what stops a mail outage from failing an order.
export const DomainEvent = {
    OrderPlaced: 'order.placed',
    OrderCancelled: 'order.cancelled',
    VendorOrderStatusChanged: 'vendor-order.status-changed',
    VendorApproved: 'vendor.approved',
} as const;

export interface OrderPlacedEvent {
    orderId: string;
    buyerId: string;
    total: number;
    itemsTotal: number;
    deliveryTotal: number;
    vendorOrders: {
        vendorOrderId: string;
        vendorId: string;
        vendorOwnerId: string;
        subtotal: number;
        deliveryFee: number;
        itemCount: number;
    }[];
}

export interface OrderCancelledEvent {
    orderId: string;
    buyerId: string;
    vendorOwnerIds: string[];
}

export interface VendorOrderStatusChangedEvent {
    orderId: string;
    vendorOrderId: string;
    buyerId: string;
    vendorId: string;
    vendorName: string;
    from: VendorOrderStatus;
    to: VendorOrderStatus;
}

export interface VendorApprovedEvent {
    vendorId: string;
    vendorName: string;
    ownerId: string;
}
