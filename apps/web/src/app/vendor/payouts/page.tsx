import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { Kpi } from '@/components/dash/charts';
import { Icon } from '@/components/icon';
import { ConnectButton, StatementCsv } from '@/components/vendor/payouts-panel';
import { api } from '@/lib/api';
import { getActiveVendor } from '@/lib/vendor';
import { formatDate, money, orderRef } from '@/lib/format';

export const metadata: Metadata = { title: 'Payouts & statements' };

interface Account { stripeConfigured: boolean; connected: boolean; payoutsEnabled: boolean; commissionRate: number }
interface Statement {
    lines: { id: string; orderId: string; updatedAt: string; subtotal: number; deliveryFee: number; commissionRate: number | null; commissionAmount: number | null; payoutAmount: number | null; payoutStatus: string; paidOutAt: string | null }[];
    totals: { sales: number; delivery: number; commission: number; payout: number; paid: number; pending: number; failed: number };
}

const STATUS: Record<string, string> = { PAID: 'status-success', PENDING: 'status-warning', FAILED: 'status-danger' };

export default async function PayoutsPage({ searchParams }: PageProps<'/vendor/payouts'>) {
    const { from, to, onboarding } = await searchParams;
    const vendor = (await getActiveVendor())!;
    const range = new URLSearchParams();
    if (typeof from === 'string' && from) range.set('from', from);
    if (typeof to === 'string' && to) range.set('to', to);
    const [account, statement] = await Promise.all([
        api<Account>(`/vendors/${vendor.id}/payouts/account`),
        api<Statement>(`/vendors/${vendor.id}/statements${range.size ? `?${range}` : ''}`),
    ]);
    const t = statement.totals;
    const csv = [['Order', 'Settled', 'Items', 'Delivery', 'Commission rate', 'Commission', 'Payout', 'Status', 'Paid out'],
        ...statement.lines.map((l) => [orderRef(l.orderId), l.updatedAt.slice(0, 10), (l.subtotal / 100).toFixed(2), (l.deliveryFee / 100).toFixed(2), l.commissionRate ?? '', ((l.commissionAmount ?? 0) / 100).toFixed(2), ((l.payoutAmount ?? 0) / 100).toFixed(2), l.payoutStatus, l.paidOutAt?.slice(0, 10) ?? ''])];

    return (
        <>
            <PageHead title="Payouts & statements" sub={`Nuvita keeps ${(account.commissionRate * 100).toFixed(0)}% commission on items; delivery fees are yours in full. Each delivered order is paid out to your bank through Stripe.`} />

            <section className={`panel p-5 mb-6 flex flex-wrap items-center gap-4 ${account.payoutsEnabled ? '' : 'border-warning/50'}`}>
                <span className={`w-11 h-11 rounded-full grid place-items-center ${account.payoutsEnabled ? 'bg-success-50 text-success' : 'bg-warning-50 text-warning'}`}><Icon name={account.payoutsEnabled ? 'check' : 'wallet'} /></span>
                <div className="flex-1 min-w-[240px]">
                    <p className="font-semibold">{account.payoutsEnabled ? 'Payouts are on' : account.connected ? 'Stripe setup is not finished' : 'Payouts are not set up yet'}</p>
                    <p className="text-sm text-ink-3">{account.payoutsEnabled
                        ? 'Delivered orders are transferred to your Stripe account automatically.'
                        : 'Until then, what you earn is held safely and released as soon as Stripe verifies your account.'}
                        {onboarding === 'done' && !account.payoutsEnabled && ' Stripe is still reviewing your details.'}</p>
                </div>
                {!account.payoutsEnabled && (account.stripeConfigured ? <ConnectButton vendorId={vendor.id} connected={account.connected} /> : <span className="text-sm text-ink-3">Stripe is not configured on this server.</span>)}
            </section>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
                <Kpi label="Item sales" value={money(t.sales)} hint="delivered orders in the period" />
                <Kpi label="Commission" value={money(t.commission)} />
                <Kpi label="Paid out" value={money(t.paid)} />
                <Kpi label="Owed to you" value={money(t.pending + t.failed)} hint={account.payoutsEnabled ? 'transferring' : 'held until payouts are on'} />
            </div>

            <section className="panel">
                <div className="panel-head flex-wrap">
                    <h2 className="panel-title">Statement</h2>
                    <form className="flex flex-wrap items-center gap-2 text-sm">
                        <label htmlFor="st-from" className="text-ink-3">From</label><input id="st-from" type="date" name="from" defaultValue={typeof from === 'string' ? from : ''} className="input input-sm w-auto" />
                        <label htmlFor="st-to" className="text-ink-3">to</label><input id="st-to" type="date" name="to" defaultValue={typeof to === 'string' ? to : ''} className="input input-sm w-auto" />
                        <button className="btn btn-secondary btn-sm">Apply</button>
                        {range.size > 0 && <Link href="/vendor/payouts" className="text-ink-3 underline">Clear</Link>}
                        <StatementCsv filename={`statement-${vendor.slug}.csv`} rows={csv} />
                    </form>
                </div>
                <div className="overflow-x-auto">
                    <table className="table">
                        <thead><tr><th>Order</th><th>Delivered</th><th className="num">Items</th><th className="num">Delivery</th><th className="num">Commission</th><th className="num">Payout</th><th>Status</th></tr></thead>
                        <tbody>
                            {statement.lines.map((l) => (
                                <tr key={l.id}>
                                    <td className="font-mono">{orderRef(l.orderId)}</td>
                                    <td>{formatDate(l.updatedAt)}</td>
                                    <td className="num">{money(l.subtotal)}</td>
                                    <td className="num">{money(l.deliveryFee)}</td>
                                    <td className="num">−{money(l.commissionAmount ?? 0)}<span className="block text-2xs text-ink-3">{l.commissionRate !== null ? `${(l.commissionRate * 100).toFixed(1)}%` : ''}</span></td>
                                    <td className="num font-semibold">{money(l.payoutAmount ?? 0)}</td>
                                    <td><span className={`status ${STATUS[l.payoutStatus] ?? 'status-neutral'}`}>{l.payoutStatus === 'PENDING' && !account.payoutsEnabled ? 'Held' : l.payoutStatus.charAt(0) + l.payoutStatus.slice(1).toLowerCase()}</span>{l.paidOutAt && <span className="block text-2xs text-ink-3">{formatDate(l.paidOutAt)}</span>}</td>
                                </tr>
                            ))}
                        </tbody>
                        <tfoot><tr className="font-semibold"><td colSpan={2}>Total</td><td className="num">{money(t.sales)}</td><td className="num">{money(t.delivery)}</td><td className="num">−{money(t.commission)}</td><td className="num">{money(t.payout)}</td><td /></tr></tfoot>
                    </table>
                    {statement.lines.length === 0 && <p className="p-8 text-center text-sm text-ink-3">Nothing settled in this period. Orders appear here once delivered.</p>}
                </div>
            </section>
        </>
    );
}
