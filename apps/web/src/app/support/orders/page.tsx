import { requireAgent } from '@/lib/support';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { StatusLabel } from '@/components/status';
import { PriorityBadge, StatusBadge } from '@/components/support/badges';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, money } from '@/lib/format';
import type { OrderStatus, ShippingSnapshot, Ticket, VendorOrderStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Order lookup' };

interface SupportOrder {
    id: string; ref: string; status: OrderStatus; total: number; itemsTotal: number; deliveryTotal: number; createdAt: string;
    shippingSnapshot: ShippingSnapshot | null;
    buyer: { id: string; name: string; email: string };
    payments: { id: string; status: string; amount: number; stripePaymentIntentId: string; createdAt: string }[];
    vendorOrders: { id: string; status: VendorOrderStatus; subtotal: number; deliveryFee: number; payoutStatus: string; updatedAt: string; vendor: { name: string; payoutsEnabled: boolean }; items: { id: string; productName: string; variantName: string | null; quantity: number; unitPrice: number }[] }[];
    supportTickets: Ticket[];
}

export default async function OrderLookupPage({ searchParams }: PageProps<'/support/orders'>) {
    await requireAgent();
    const { ref } = await searchParams;
    const term = typeof ref === 'string' ? ref.trim() : '';
    let order: SupportOrder | null = null;
    let missing = false;
    if (term) {
        try {
            order = await api<SupportOrder>(`/support/orders/${encodeURIComponent(term)}`);
        } catch (error) {
            if (error instanceof ApiError && error.status === 404) missing = true;
            else throw error;
        }
    }
    return (
        <>
            <PageHead title="Order lookup" sub="Paste the reference the customer quotes (NV-1A2B3C) to see every shipment, its payment and its payout." />
            <form className="flex gap-2 max-w-lg">
                <label htmlFor="ref" className="sr-only">Order reference</label>
                <input id="ref" name="ref" className="input font-mono uppercase" placeholder="NV-1A2B3C" defaultValue={term} autoFocus />
                <button className="btn btn-primary">Look up</button>
            </form>
            {missing && <p className="mt-6 panel p-6 text-sm">No order matches <span className="font-mono">{term}</span>. Ask the customer for the reference shown on their order page or confirmation.</p>}
            {order && (
                <div className="mt-6 grid xl:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
                    <div className="space-y-4">
                        <div className="panel p-4 flex flex-wrap items-center gap-4">
                            <span className="font-mono text-lg">{order.ref}</span>
                            <StatusLabel status={order.status} orderLevel />
                            <span className="text-sm text-ink-3">placed {formatDateTime(order.createdAt)}</span>
                            <span className="ml-auto font-semibold tabular">{money(order.total)}</span>
                        </div>
                        {order.vendorOrders.map((vo) => (
                            <section key={vo.id} className="panel">
                                <div className="panel-head">
                                    <h2 className="panel-title">{vo.vendor.name}</h2>
                                    <span className="flex items-center gap-3 text-xs"><StatusLabel status={vo.status} /><span className="text-ink-3">updated {formatDateTime(vo.updatedAt)}</span></span>
                                </div>
                                <ul className="divide-line text-sm">{vo.items.map((i) => <li key={i.id} className="px-4 py-2 flex justify-between gap-3"><span>{i.quantity}× {i.productName}{i.variantName && <span className="text-ink-3"> · {i.variantName}</span>}</span><span className="tabular">{money(i.unitPrice * i.quantity)}</span></li>)}</ul>
                                <p className="px-4 py-2 border-t border-line text-xs text-ink-3">Items {money(vo.subtotal)} · delivery {money(vo.deliveryFee)} · vendor payout {vo.payoutStatus.toLowerCase().replace('_', ' ')}{vo.payoutStatus === 'PENDING' && !vo.vendor.payoutsEnabled ? ' (held: Stripe not set up)' : ''}</p>
                            </section>
                        ))}
                    </div>
                    <aside className="space-y-4">
                        <section className="panel p-4 text-sm">
                            <h2 className="panel-title">Buyer</h2>
                            <Link href={`/support/customers/${order.buyer.id}`} className="mt-2 block font-medium hover:underline">{order.buyer.name}</Link>
                            <p className="text-ink-3">{order.buyer.email}</p>
                            {order.shippingSnapshot && <p className="mt-2 text-ink-2">{order.shippingSnapshot.line1}, {order.shippingSnapshot.city}, {order.shippingSnapshot.state}</p>}
                        </section>
                        <section className="panel p-4 text-sm">
                            <h2 className="panel-title">Payments</h2>
                            <ul className="mt-2 space-y-2">{order.payments.map((p) => (
                                <li key={p.id}><b className={p.status === 'SUCCEEDED' ? 'text-success' : p.status === 'FAILED' ? 'text-danger' : ''}>{p.status.toLowerCase()}</b> · {money(p.amount)}<span className="block font-mono text-2xs text-ink-3 break-all">{p.stripePaymentIntentId}</span></li>
                            ))}{order.payments.length === 0 && <li className="text-ink-3">No payment attempt yet - the order is waiting for the customer to pay.</li>}</ul>
                        </section>
                        <section className="panel p-4 text-sm">
                            <h2 className="panel-title">Tickets about this order</h2>
                            <ul className="mt-2 space-y-2">{order.supportTickets.map((t) => <li key={t.id} className="flex flex-wrap gap-2 items-center"><Link href={`/support/tickets/${t.id}`} className="font-mono hover:underline">{t.ref}</Link><PriorityBadge priority={t.priority} /><StatusBadge status={t.status} /></li>)}
                                {order.supportTickets.length === 0 && <li className="text-ink-3">None</li>}</ul>
                        </section>
                    </aside>
                </div>
            )}
        </>
    );
}
