import { requireAgent } from '@/lib/support';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Customers' };

type Row = { id: string; name: string; email: string; isVendor: boolean; isAdmin: boolean; isSupport: boolean; createdAt: string; _count: { orders: number; ticketsRequested: number } };

export default async function CustomersPage({ searchParams }: PageProps<'/support/customers'>) {
    await requireAgent();
    const { q } = await searchParams;
    const term = typeof q === 'string' ? q : '';
    const rows = term.trim().length >= 2 ? await api<Row[]>(`/support/customers?q=${encodeURIComponent(term)}`) : [];
    return (
        <>
            <PageHead title="Customers" sub="Find an account by email or name to see their orders, addresses, tickets and sessions in one place." />
            <form className="flex gap-2 max-w-lg">
                <label htmlFor="cq" className="sr-only">Email or name</label>
                <input id="cq" name="q" className="input" placeholder="jordan@nuvita.test or Jordan" defaultValue={term} autoFocus />
                <button className="btn btn-primary">Search</button>
            </form>
            {term && (
                <div className="mt-6 panel overflow-x-auto">
                    <table className="table">
                        <thead><tr><th>Name</th><th>Email</th><th>Account</th><th className="num">Orders</th><th className="num">Tickets</th><th>Joined</th></tr></thead>
                        <tbody>{rows.map((r) => (
                            <tr key={r.id}>
                                <td><Link href={`/support/customers/${r.id}`} className="font-medium hover:underline">{r.name}</Link></td>
                                <td>{r.email}</td>
                                <td className="space-x-1">{r.isVendor && <span className="badge badge-brand">Vendor</span>}{r.isSupport && <span className="badge badge-info">Support</span>}{r.isAdmin && <span className="badge badge-info">Admin</span>}{!r.isVendor && !r.isAdmin && !r.isSupport && <span className="badge badge-neutral">Customer</span>}</td>
                                <td className="num">{r._count.orders}</td>
                                <td className="num">{r._count.ticketsRequested}</td>
                                <td>{formatDate(r.createdAt)}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                    {rows.length === 0 && <p className="p-8 text-center text-sm text-ink-3">No account matches “{term}”.</p>}
                </div>
            )}
        </>
    );
}
