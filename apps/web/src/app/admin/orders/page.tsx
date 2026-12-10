import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { StatusLabel } from '@/components/status';
import { api } from '@/lib/api';
import { formatDateTime, money, orderRef } from '@/lib/format';
import type { OrderStatus, Paginated, VendorOrderStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Orders' };

type Row = { id: string; status: OrderStatus; total: number; createdAt: string; buyer: { name: string; email: string }; vendorOrders: { id: string; status: VendorOrderStatus; subtotal: number; vendor: { name: string } }[] };
const TABS = ['', 'PENDING', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

export default async function AdminOrders({ searchParams }: PageProps<'/admin/orders'>) {
    const { status, page } = await searchParams;
    const current = typeof status === 'string' ? status : '';
    const n = Math.max(1, Number(page) || 1);
    const orders = await api<Paginated<Row>>(`/admin/orders?limit=25&page=${n}${current ? `&status=${current}` : ''}`);
    return (
        <>
            <PageHead title="Orders" sub={`${orders.meta.total} orders`} />
            <nav className="tabbar mb-4" aria-label="Order status">
                {TABS.map((t) => <Link key={t} href={t ? `/admin/orders?status=${t}` : '/admin/orders'} className="tab" aria-selected={current === t} role="tab">{t ? t.charAt(0) + t.slice(1).toLowerCase() : 'All'}</Link>)}
            </nav>
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th>Vendor shipments</th><th className="num">Total</th><th>Status</th></tr></thead>
                    <tbody>{orders.data.map((o) => (
                        <tr key={o.id}>
                            <td className="font-mono">{orderRef(o.id)}</td>
                            <td>{o.buyer.name}<span className="block text-xs text-ink-3">{o.buyer.email}</span></td>
                            <td className="whitespace-nowrap">{formatDateTime(o.createdAt)}</td>
                            <td><ul className="space-y-1">{o.vendorOrders.map((v) => <li key={v.id} className="flex items-center gap-2 text-xs"><StatusLabel status={v.status} /><span className="truncate max-w-[180px]">{v.vendor.name}</span></li>)}</ul></td>
                            <td className="num">{money(o.total)}</td>
                            <td><StatusLabel status={o.status} orderLevel /></td>
                        </tr>
                    ))}</tbody>
                </table>
            </div>
            {orders.meta.pageCount > 1 && (
                <nav className="mt-4 flex justify-center gap-2 text-sm" aria-label="Pagination">
                    {n > 1 && <Link className="btn btn-secondary btn-sm" href={`/admin/orders?page=${n - 1}${current ? `&status=${current}` : ''}`}>Previous</Link>}
                    <span className="self-center text-ink-3">Page {n} of {orders.meta.pageCount}</span>
                    {n < orders.meta.pageCount && <Link className="btn btn-secondary btn-sm" href={`/admin/orders?page=${n + 1}${current ? `&status=${current}` : ''}`}>Next</Link>}
                </nav>
            )}
        </>
    );
}
