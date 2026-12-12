import { requireAgent } from '@/lib/support';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/dash/shell';
import { Kpi } from '@/components/dash/charts';
import { StatusLabel } from '@/components/status';
import { PriorityBadge, StatusBadge } from '@/components/support/badges';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatDateTime, money } from '@/lib/format';
import type { Address, OrderStatus, Ticket, VendorOrderStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Customer' };

interface Customer360 {
    id: string; name: string; email: string; isVendor: boolean; isAdmin: boolean; isSupport: boolean; createdAt: string; activeSessions: number;
    addresses: Address[];
    vendors: { id: string; name: string; slug: string; isApproved: boolean; payoutsEnabled: boolean }[];
    orders: { id: string; ref: string; status: OrderStatus; total: number; createdAt: string; vendorOrders: { id: string; status: VendorOrderStatus; subtotal: number; vendor: { name: string } }[] }[];
    ticketsRequested: Ticket[];
    notifications: { id: string; title: string; createdAt: string; readAt: string | null }[];
    cart: { items: { id: string; quantity: number; product: { name: string } }[] } | null;
    _count: { reviews: number };
}

export default async function CustomerPage({ params }: PageProps<'/support/customers/[id]'>) {
    await requireAgent();
    const { id } = await params;
    let c: Customer360;
    try {
        c = await api<Customer360>(`/support/customers/${encodeURIComponent(id)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
    const spent = c.orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'PENDING').reduce((n, o) => n + o.total, 0);
    return (
        <>
            <PageHead title={c.name} sub={<>{c.email} · customer since {formatDate(c.createdAt)}{c.isVendor && ' · vendor'}</>}
                actions={<Link href="/support/customers" className="btn btn-ghost btn-sm">Search again</Link>} />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Orders" value={c.orders.length} hint={`${money(spent)} paid`} />
                <Kpi label="Open tickets" value={c.ticketsRequested.filter((t) => !['RESOLVED', 'CLOSED'].includes(t.status)).length} hint={`${c.ticketsRequested.length} all time`} />
                <Kpi label="Signed-in devices" value={c.activeSessions} hint="active refresh sessions" />
                <Kpi label="In cart now" value={c.cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0} hint={c.cart?.items.slice(0, 2).map((i) => i.product.name).join(', ')} />
            </div>
            <div className="mt-6 grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
                <div className="space-y-6">
                    <section className="panel overflow-x-auto">
                        <div className="panel-head"><h2 className="panel-title">Orders</h2></div>
                        <table className="table">
                            <thead><tr><th>Order</th><th>Placed</th><th>Shipments</th><th className="num">Total</th><th>Status</th></tr></thead>
                            <tbody>{c.orders.map((o) => (
                                <tr key={o.id}>
                                    <td><Link href={`/support/orders?ref=${o.ref}`} className="font-mono hover:underline">{o.ref}</Link></td>
                                    <td>{formatDateTime(o.createdAt)}</td>
                                    <td><ul className="space-y-0.5">{o.vendorOrders.map((v) => <li key={v.id} className="flex gap-2 items-center text-xs"><StatusLabel status={v.status} /><span className="truncate max-w-[160px]">{v.vendor.name}</span></li>)}</ul></td>
                                    <td className="num">{money(o.total)}</td>
                                    <td><StatusLabel status={o.status} orderLevel /></td>
                                </tr>
                            ))}</tbody>
                        </table>
                    </section>
                    <section className="panel">
                        <div className="panel-head"><h2 className="panel-title">Tickets</h2></div>
                        <ul className="divide-line">{c.ticketsRequested.map((t) => (
                            <li key={t.id} className="px-4 py-3 flex flex-wrap items-center gap-3 text-sm">
                                <span className="font-mono">{t.ref}</span>
                                <Link href={`/support/tickets/${t.id}`} className="flex-1 hover:underline">{t.subject}</Link>
                                <PriorityBadge priority={t.priority} /><StatusBadge status={t.status} />
                            </li>
                        ))}{c.ticketsRequested.length === 0 && <li className="p-4 text-sm text-ink-3">No tickets.</li>}</ul>
                    </section>
                </div>
                <aside className="space-y-4">
                    <section className="panel p-4 text-sm">
                        <h2 className="panel-title">Addresses</h2>
                        <ul className="mt-2 space-y-2">{c.addresses.map((a) => <li key={a.id}><b>{a.label ?? 'Address'}</b>{a.isDefault && <span className="badge badge-brand ml-2">Default</span>}<span className="block text-ink-3">{a.line1}, {a.city}, {a.state} {a.postalCode}</span></li>)}</ul>
                    </section>
                    {c.vendors.length > 0 && (
                        <section className="panel p-4 text-sm">
                            <h2 className="panel-title">Storefronts</h2>
                            <ul className="mt-2 space-y-2">{c.vendors.map((v) => <li key={v.id}><b>{v.name}</b><span className="block text-ink-3">{v.isApproved ? 'Live' : 'Awaiting approval'} · payouts {v.payoutsEnabled ? 'on' : 'not set up (held)'}</span></li>)}</ul>
                        </section>
                    )}
                    <section className="panel p-4 text-sm">
                        <h2 className="panel-title">Recent notifications</h2>
                        <ul className="mt-2 space-y-1.5">{c.notifications.map((n) => <li key={n.id} className={n.readAt ? 'text-ink-3' : ''}>{n.title}<span className="block text-2xs text-ink-3">{formatDateTime(n.createdAt)}{n.readAt ? '' : ' · unread'}</span></li>)}</ul>
                    </section>
                </aside>
            </div>
        </>
    );
}
