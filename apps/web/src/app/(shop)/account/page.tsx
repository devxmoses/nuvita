import Link from 'next/link';
import { OrderList } from '@/components/account/order-list';
import { api } from '@/lib/api';
import { getCurrentUser, getDefaultAddress } from '@/lib/data';
import type { Order } from '@/lib/types';

export default async function AccountOverview() {
    const [user, orders, address, pending] = await Promise.all([
        getCurrentUser(),
        api<Order[]>('/orders'),
        getDefaultAddress(),
        api<{ productId: string }[]>('/reviews/pending'),
    ]);
    const active = orders.filter((o) => o.status === 'PAID' || o.status === 'SHIPPED' || o.status === 'PENDING');
    return (
        <div>
            <h1 className="font-display text-4xl">Hello, {user?.name.split(' ')[0]}</h1>
            <div className="mt-6 grid sm:grid-cols-3 gap-4">
                <Link href="/account/orders" className="panel p-5 hover:border-line-2"><p className="text-sm text-ink-3">In progress</p><p className="text-3xl font-semibold mt-1">{active.length}</p><p className="text-xs text-ink-3 mt-1">orders on their way</p></Link>
                <Link href="/account/reviews" className="panel p-5 hover:border-line-2"><p className="text-sm text-ink-3">To review</p><p className="text-3xl font-semibold mt-1">{pending.length}</p><p className="text-xs text-ink-3 mt-1">delivered products</p></Link>
                <Link href="/account/addresses" className="panel p-5 hover:border-line-2"><p className="text-sm text-ink-3">Default address</p><p className="font-semibold mt-1 truncate">{address ? `${address.line1}` : 'None yet'}</p><p className="text-xs text-ink-3 mt-1">{address ? `${address.city}, ${address.state}` : 'Add one for delivery quotes'}</p></Link>
            </div>
            <section className="mt-10">
                <div className="flex items-end justify-between"><h2 className="text-xl font-semibold">Recent orders</h2><Link href="/account/orders" className="text-sm text-brand hover:underline">All orders</Link></div>
                <OrderList orders={orders.slice(0, 4)} />
            </section>
        </div>
    );
}
