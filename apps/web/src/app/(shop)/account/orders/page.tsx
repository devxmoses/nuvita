import type { Metadata } from 'next';
import { OrderList } from '@/components/account/order-list';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';

export const metadata: Metadata = { title: 'Orders' };

export default async function OrdersPage() {
    const orders = await api<Order[]>('/orders');
    return (
        <div>
            <h1 className="font-display text-4xl">Orders</h1>
            <p className="mt-2 text-ink-3">Each order is split into one shipment per vendor. Open an order to track every part.</p>
            <OrderList orders={orders} />
        </div>
    );
}
