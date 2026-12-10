import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { VendorActions } from '@/components/admin/vendor-actions';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Vendors' };

type Row = {
    id: string; name: string; slug: string; city: string | null; isApproved: boolean; createdAt: string; commissionRate: number | null;
    payoutsEnabled: boolean; stripeAccountId: string | null; owner: { name: string; email: string }; _count: { products: number; vendorOrders: number };
};

export default async function AdminVendors({ searchParams }: PageProps<'/admin/vendors'>) {
    const { filter } = await searchParams;
    const all = await api<Row[]>('/vendors/all');
    const pending = all.filter((v) => !v.isApproved);
    const shown = filter === 'pending' ? pending : all;
    return (
        <>
            <PageHead title="Vendors & payouts" sub={`${all.length} vendors · ${pending.length} awaiting approval`} />
            <nav className="tabbar mb-4"><Link href="/admin/vendors" className="tab" aria-selected={filter !== 'pending'} role="tab">All<span className="n">{all.length}</span></Link><Link href="/admin/vendors?filter=pending" className="tab" aria-selected={filter === 'pending'} role="tab">Awaiting approval<span className="n">{pending.length}</span></Link></nav>
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Vendor</th><th>Owner</th><th className="num">Products</th><th className="num">Orders</th><th>Payouts</th><th>Status</th><th /></tr></thead>
                    <tbody>{shown.map((v) => (
                        <tr key={v.id}>
                            <td><span className="font-medium">{v.name}</span><span className="block text-xs text-ink-3">{v.city} · since {formatDate(v.createdAt, { month: 'short', year: 'numeric' })}</span></td>
                            <td>{v.owner.name}<span className="block text-xs text-ink-3">{v.owner.email}</span></td>
                            <td className="num">{v._count.products}</td>
                            <td className="num">{v._count.vendorOrders}</td>
                            <td>{v.payoutsEnabled ? <span className="status status-success">Stripe ready</span> : v.stripeAccountId ? <span className="status status-warning">Onboarding</span> : <span className="status status-neutral">Not set up</span>}</td>
                            <td>{v.isApproved ? <span className="status status-success">Live</span> : <span className="status status-warning">Pending</span>}</td>
                            <td><VendorActions id={v.id} approved={v.isApproved} rate={v.commissionRate} /></td>
                        </tr>
                    ))}</tbody>
                </table>
            </div>
        </>
    );
}
