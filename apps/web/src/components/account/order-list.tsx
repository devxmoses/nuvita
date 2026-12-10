import Link from 'next/link';
import { Icon } from '../icon';
import { StatusLabel } from '../status';
import { formatDate, money, orderRef } from '@/lib/format';
import type { Order } from '@/lib/types';

export function OrderList({ orders }: { orders: Order[] }) {
    if (!orders.length) {
        return (
            <div className="mt-4 panel p-10 text-center">
                <Icon name="box" className="w-8 h-8 mx-auto text-ink-3" />
                <p className="mt-3 font-semibold">No orders yet</p>
                <Link href="/shop" className="btn btn-primary mt-4">Start shopping</Link>
            </div>
        );
    }
    return (
        <ul className="mt-4 space-y-3">
            {orders.map((o) => (
                <li key={o.id}>
                    <Link href={`/account/orders/${o.id}`} className="panel p-4 flex flex-wrap items-center gap-x-6 gap-y-2 hover:border-line-2">
                        <span className="font-mono text-sm">{orderRef(o.id)}</span>
                        <span className="text-sm text-ink-3">{formatDate(o.createdAt)}</span>
                        <StatusLabel status={o.status} orderLevel />
                        <span className="text-sm text-ink-3">{o.vendorOrders.length} {o.vendorOrders.length === 1 ? 'shipment' : 'shipments'} · {o.items.reduce((n, i) => n + i.quantity, 0)} items</span>
                        <span className="ml-auto font-semibold tabular">{money(o.total)}</span>
                        <Icon name="chevronRight" className="w-4 h-4 text-ink-3" />
                    </Link>
                </li>
            ))}
        </ul>
    );
}
