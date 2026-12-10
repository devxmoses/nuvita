import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { AreaChart, Kpi } from '@/components/dash/charts';
import { StatusLabel } from '@/components/status';
import { api } from '@/lib/api';
import { formatDateTime, money, orderRef } from '@/lib/format';
import type { DailyPoint, OrderStatus } from '@/lib/types';

interface Overview {
    windowDays: number; revenue: number; orders: number; averageOrderValue: number; newUsers: number; series: DailyPoint[];
    queues: { pendingVendors: number; pendingSpecies: number };
    recentOrders: { id: string; status: OrderStatus; total: number; createdAt: string; buyer: { name: string }; _count: { vendorOrders: number } }[];
}
type Payouts = Partial<Record<'PENDING' | 'PAID' | 'FAILED', { count: number; commission: number; payout: number }>>;

export default async function AdminOverview() {
    const [overview, payouts] = await Promise.all([api<Overview>('/admin/overview'), api<Payouts>('/admin/payouts')]);
    const commission = (payouts.PAID?.commission ?? 0) + (payouts.PENDING?.commission ?? 0) + (payouts.FAILED?.commission ?? 0);
    return (
        <>
            <PageHead title="Marketplace overview" sub={`Collected revenue over the last ${overview.windowDays} days`} />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Kpi label="Gross sales" value={money(overview.revenue)} hint="paid, shipped and delivered orders" />
                <Kpi label="Orders" value={overview.orders} hint={`avg ${money(overview.averageOrderValue)}`} />
                <Kpi label="Commission earned" value={money(commission)} hint="on delivered vendor orders, all time" />
                <Kpi label="New customers" value={overview.newUsers} />
            </div>
            <div className="mt-6 grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6">
                <section className="panel">
                    <div className="panel-head"><h2 className="panel-title">Gross sales</h2><span className="text-xs text-ink-3">daily</span></div>
                    <div className="p-4"><AreaChart series={overview.series} label="Daily gross sales" /></div>
                </section>
                <div className="space-y-6">
                    <section className="panel">
                        <div className="panel-head"><h2 className="panel-title">Needs attention</h2></div>
                        <ul className="divide-line text-sm">
                            <li><Link href="/admin/vendors?filter=pending" className="flex justify-between px-4 py-3 hover:bg-sunk"><span>Vendors awaiting approval</span><b className="tabular">{overview.queues.pendingVendors}</b></Link></li>
                            <li><Link href="/admin/species" className="flex justify-between px-4 py-3 hover:bg-sunk"><span>Species suggestions</span><b className="tabular">{overview.queues.pendingSpecies}</b></Link></li>
                            <li><Link href="/admin/vendors" className="flex justify-between px-4 py-3 hover:bg-sunk"><span>Payouts held or failed</span><b className="tabular">{(payouts.PENDING?.count ?? 0) + (payouts.FAILED?.count ?? 0)}</b></Link></li>
                        </ul>
                    </section>
                    <section className="panel p-4 text-sm space-y-2">
                        <h2 className="panel-title">Vendor payouts</h2>
                        <p className="flex justify-between"><span className="text-ink-3">Paid out</span><b className="tabular">{money(payouts.PAID?.payout ?? 0)}</b></p>
                        <p className="flex justify-between"><span className="text-ink-3">Owed to vendors</span><b className="tabular">{money(payouts.PENDING?.payout ?? 0)}</b></p>
                        {payouts.FAILED && <p className="flex justify-between text-danger"><span>Failed</span><b className="tabular">{money(payouts.FAILED.payout)}</b></p>}
                    </section>
                </div>
            </div>
            <section className="panel mt-6">
                <div className="panel-head"><h2 className="panel-title">Latest orders</h2><Link href="/admin/orders" className="text-xs text-brand hover:underline">All orders</Link></div>
                <div className="overflow-x-auto">
                    <table className="table">
                        <thead><tr><th>Order</th><th>Customer</th><th>Placed</th><th className="num">Shipments</th><th className="num">Total</th><th>Status</th></tr></thead>
                        <tbody>{overview.recentOrders.map((o) => (
                            <tr key={o.id}><td className="font-mono">{orderRef(o.id)}</td><td>{o.buyer.name}</td><td>{formatDateTime(o.createdAt)}</td><td className="num">{o._count.vendorOrders}</td><td className="num">{money(o.total)}</td><td><StatusLabel status={o.status} orderLevel /></td></tr>
                        ))}</tbody>
                    </table>
                </div>
            </section>
        </>
    );
}
