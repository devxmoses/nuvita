import type { OrderStatus, VendorOrderStatus } from '@/lib/types';

const TONE: Record<string, string> = {
    PENDING: 'status-warning', PAID: 'status-info', ACCEPTED: 'status-info', SHIPPED: 'status-brand',
    DELIVERED: 'status-success', CANCELLED: 'status-neutral',
};
const LABEL: Record<string, string> = {
    PENDING: 'Pending', PAID: 'Paid', ACCEPTED: 'Accepted', SHIPPED: 'Shipped', DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
};

// Status is never colour alone: the dot comes with a word.
export function StatusLabel({ status, orderLevel }: { status: OrderStatus | VendorOrderStatus; orderLevel?: boolean }) {
    const label = orderLevel && status === 'PENDING' ? 'Awaiting payment' : LABEL[status] ?? status;
    return <span className={`status ${TONE[status] ?? 'status-neutral'}`}>{label}</span>;
}
