import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { AreaChart, HBars, Kpi } from '@/components/dash/charts';
import { Icon } from '@/components/icon';
import { api } from '@/lib/api';
import { getActiveVendor } from '@/lib/vendor';
import { money } from '@/lib/format';
import type { VendorStats } from '@/lib/types';

export default async function VendorDashboard() {
    const vendor = (await getActiveVendor())!;
    const stats = await api<VendorStats>(`/vendors/${vendor.id}/stats`);
    const pipeline = [
        ['PENDING', 'New', 'warning'], ['ACCEPTED', 'Accepted', 'info'], ['SHIPPED', 'Shipped', 'brand'], ['DELIVERED', 'Delivered', 'success'],
    ] as const;

    return (
        <>
            <PageHead title={`Good to see you, ${vendor.name.split(' ')[0]}`} sub={`The last ${stats.windowDays} days, excluding cancelled orders`}
                actions={<Link href="/vendor/products/new" className="btn btn-primary btn-sm"><Icon name="plus" className="w-4 h-4" />Add product</Link>} />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Revenue" value={money(stats.revenue)} hint="item sales, before commission" />
                <Kpi label="Orders" value={stats.orders} hint={`${stats.ordersByStatus.PENDING ?? 0} waiting for you`} />
                <Kpi label="Average order" value={money(stats.averageOrderValue)} />
                <Kpi label="Rating" value={stats.ratingCount ? stats.ratingAvg.toFixed(2) : '—'} hint={`${stats.ratingCount} verified reviews`} />
            </div>

            <div className="mt-6 grid xl:grid-cols-[minmax(0,1fr)_360px] gap-6">
                <section className="panel">
                    <div className="panel-head"><h2 className="panel-title">Revenue</h2><span className="text-xs text-ink-3">daily</span></div>
                    <div className="p-4"><AreaChart series={stats.series} label={`Daily revenue for the last ${stats.windowDays} days`} /></div>
                </section>
                <section className="panel">
                    <div className="panel-head"><h2 className="panel-title">Order pipeline</h2><Link href="/vendor/orders" className="text-xs text-brand hover:underline">Open orders</Link></div>
                    <ul className="p-4 grid grid-cols-2 gap-3">
                        {pipeline.map(([status, label, tone]) => (
                            <li key={status}>
                                <Link href={`/vendor/orders?status=${status}`} className="block rounded-lg border border-line p-3 hover:border-line-2">
                                    <span className={`status status-${tone}`}>{label}</span>
                                    <span className="block text-2xl font-semibold mt-1 tabular">{stats.ordersByStatus[status] ?? 0}</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>

            <div className="mt-6 grid lg:grid-cols-2 gap-6">
                <section className="panel">
                    <div className="panel-head"><h2 className="panel-title">Best sellers</h2><span className="text-xs text-ink-3">units sold, all time</span></div>
                    <div className="p-4"><HBars rows={stats.topProducts.map((p) => ({ label: p.name, value: p.soldCount }))} /></div>
                </section>
                <section className="panel">
                    <div className="panel-head"><h2 className="panel-title">Low stock</h2><Link href="/vendor/products" className="text-xs text-brand hover:underline">Manage stock</Link></div>
                    {stats.lowStock.length === 0 ? <p className="p-6 text-sm text-ink-3">Everything is well stocked.</p> : (
                        <ul className="divide-line">
                            {stats.lowStock.map((item) => (
                                <li key={item.variantId ?? item.productId} className="px-4 py-3 flex items-center gap-3 text-sm">
                                    <span className="flex-1 truncate">{item.name}</span>
                                    <span className={`badge ${item.stock === 0 ? 'badge-danger' : 'badge-warning'}`}>{item.stock === 0 ? 'Out of stock' : `${item.stock} left`}</span>
                                    <Link href={`/vendor/products/${item.productId}`} className="text-brand hover:underline">Restock</Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}
