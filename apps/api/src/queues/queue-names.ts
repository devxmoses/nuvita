export const QUEUE_EMAIL = 'email';
export const QUEUE_PAYOUTS = 'payouts';
export const QUEUE_MAINTENANCE = 'maintenance';

export const EmailJob = {
    OrderConfirmation: 'order-confirmation',
    VendorNewOrder: 'vendor-new-order',
    OrderStatusChanged: 'order-status-changed',
    VendorApproved: 'vendor-approved',
} as const;

export type EmailJobName = (typeof EmailJob)[keyof typeof EmailJob];

export interface OrderConfirmationPayload {
    orderId: string;
    buyerId: string;
}

export interface VendorNewOrderPayload {
    vendorOrderId: string;
    vendorOwnerId: string;
}

export interface OrderStatusChangedPayload {
    orderId: string;
    vendorOrderId: string;
    buyerId: string;
    vendorName: string;
    status: string;
}

export interface VendorApprovedPayload {
    vendorId: string;
    ownerId: string;
    vendorName: string;
}
