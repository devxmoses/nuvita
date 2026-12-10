'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { StatusLabel } from '../status';
import { apiClient } from '@/lib/client';
import { formatDateTime, money, orderRef } from '@/lib/format';
import { useToast } from '../providers';
import type { VendorOrder, VendorOrderStatus } from '@/lib/types';

// The next step for each status, matching the API's forward-only state machine
const NEXT: Partial<Record<VendorOrderStatus, { to: VendorOrderStatus; label: string }>> = {
    PENDING: { to: 'ACCEPTED', label: 'Accept' },
    ACCEPTED: { to: 'SHIPPED', label: 'Mark shipped' },
    SHIPPED: { to: 'DELIVERED', label: 'Mark delivered' },
};

export function VendorOrdersTable({ orders, vendorName }: { orders: VendorOrder[]; vendorName: string }) {
    const router = useRouter();
    const toast = useToast();
    const [busy, setBusy] = useState<string | null>(null);
    const [open, setOpen] = useState<VendorOrder | null>(null);

    const move = async (order: VendorOrder, to: VendorOrderStatus) => {
        setBusy(order.id);
        try {
            await apiClient(`/orders/vendor-orders/${order.id}/status`, { method: 'PATCH', body: { status: to } });
            toast(to === 'CANCELLED' ? 'Order cancelled' : `Order moved to ${to.toLowerCase()}`);
            setOpen(null);
            router.refresh();
        } catch (e) {
            toast((e as Error).message, { tone: 'error' });
        } finally {
            setBusy(null);
        }
    };

    const exportCsv = () => {
        const rows = [['Order', 'Placed', 'City', 'Product', 'Variant', 'Qty', 'Unit price', 'Status'],
            ...orders.flatMap((o) => o.items.map((i) => [orderRef(o.orderId), o.createdAt, o.order?.shippingSnapshot?.city ?? '', i.productName, i.variantName ?? '', i.quantity, (i.unitPrice / 100).toFixed(2), o.status]))];
        const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: `${vendorName.toLowerCase().replace(/\W+/g, '-')}-pick-list.csv` });
        a.click();
    };

    if (orders.length === 0) return <div className="panel p-10 text-center text-sm text-ink-3">No orders here.</div>;

    return (
        <>
            <div className="flex justify-end mb-3"><button type="button" className="btn btn-secondary btn-sm" onClick={exportCsv}><Icon name="download" className="w-4 h-4" />Pick list (CSV)</button></div>
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Order</th><th>Placed</th><th>Deliver to</th><th>Items</th><th className="num">Total</th><th>Status</th><th /></tr></thead>
                    <tbody>
                        {orders.map((o) => {
                            const next = NEXT[o.status];
                            const address = o.order?.shippingSnapshot;
                            return (
                                <tr key={o.id}>
                                    <td><button type="button" className="font-mono font-medium text-brand hover:underline" onClick={() => setOpen(o)}>{orderRef(o.orderId)}</button></td>
                                    <td className="whitespace-nowrap">{formatDateTime(o.createdAt)}</td>
                                    <td>{address ? <>{address.city}<span className="block text-xs text-ink-3">{address.state}</span></> : '—'}</td>
                                    <td><span className="block max-w-[260px] truncate">{o.items.map((i) => `${i.quantity}× ${i.productName}`).join(', ')}</span></td>
                                    <td className="num">{money(o.subtotal + o.deliveryFee)}</td>
                                    <td><StatusLabel status={o.status} /></td>
                                    <td className="text-right whitespace-nowrap">
                                        {next && <button type="button" className={`btn btn-sm ${o.status === 'PENDING' ? 'btn-primary' : 'btn-secondary'}`} aria-busy={busy === o.id} onClick={() => move(o, next.to)}>{next.label}</button>}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {open && (
                <>
                    <div className="overlay is-open" onClick={() => setOpen(null)} aria-hidden="true" />
                    <aside className="drawer drawer-wide is-open" role="dialog" aria-modal="true" aria-label={`Order ${orderRef(open.orderId)}`}>
                        <div className="flex items-center justify-between gap-3 px-5 h-14 border-b border-line">
                            <h2 className="font-semibold">Order <span className="font-mono">{orderRef(open.orderId)}</span></h2>
                            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => setOpen(null)} aria-label="Close"><Icon name="x" className="w-4 h-4" /></button>
                        </div>
                        <div className="flex-1 overflow-auto p-5 space-y-5">
                            <div className="flex items-center gap-3"><StatusLabel status={open.status} /><span className="text-sm text-ink-3">Placed {formatDateTime(open.createdAt)}</span></div>
                            {open.order?.shippingSnapshot && (
                                <div className="panel p-4 text-sm">
                                    <p className="font-semibold">Deliver to</p>
                                    <p className="mt-1 text-ink-2">{open.order.shippingSnapshot.line1}{open.order.shippingSnapshot.line2 && `, ${open.order.shippingSnapshot.line2}`}<br />{open.order.shippingSnapshot.city}, {open.order.shippingSnapshot.state} {open.order.shippingSnapshot.postalCode}</p>
                                    {open.order.shippingSnapshot.phone && <p className="mt-1 text-ink-3">{open.order.shippingSnapshot.phone}</p>}
                                </div>
                            )}
                            <table className="table">
                                <thead><tr><th>Item</th><th className="num">Qty</th><th className="num">Price</th></tr></thead>
                                <tbody>{open.items.map((i) => <tr key={i.id}><td><Link href={`/products/${i.productId}`} className="hover:underline">{i.productName}</Link>{i.variantName && <span className="block text-xs text-ink-3">{i.variantName}</span>}</td><td className="num">{i.quantity}</td><td className="num">{money(i.unitPrice * i.quantity)}</td></tr>)}</tbody>
                            </table>
                            <div className="text-sm space-y-1 text-right">
                                <p>Items <b className="tabular">{money(open.subtotal)}</b></p>
                                <p>Delivery <b className="tabular">{money(open.deliveryFee)}</b></p>
                                {open.commissionAmount != null && <p className="text-ink-3">Commission <span className="tabular">−{money(open.commissionAmount)}</span> · payout <b className="tabular text-ink">{money(open.payoutAmount ?? 0)}</b></p>}
                            </div>
                        </div>
                        <div className="px-5 py-3 border-t border-line flex flex-wrap justify-end gap-2">
                            {(open.status === 'PENDING' || open.status === 'ACCEPTED') && (
                                <button type="button" className="btn btn-ghost text-danger" onClick={() => { if (confirm('Cancel your part of this order? The buyer is notified.')) move(open, 'CANCELLED'); }}>Cancel shipment</button>
                            )}
                            {NEXT[open.status] && <button type="button" className="btn btn-primary" aria-busy={busy === open.id} onClick={() => move(open, NEXT[open.status]!.to)}>{NEXT[open.status]!.label}</button>}
                        </div>
                    </aside>
                </>
            )}
        </>
    );
}
