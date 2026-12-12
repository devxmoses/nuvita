import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { StatusLabel } from '@/components/status';
import { PendingOrderActions, ReviewButton } from '@/components/account/order-actions';
import { api, ApiError, publicApi } from '@/lib/api';
import { formatDateTime, money, orderRef } from '@/lib/format';
import type { Order, VendorOrderStatus } from '@/lib/types';

export const metadata: Metadata = { title: 'Order' };

const STEPS: { status: VendorOrderStatus; label: string; body: string }[] = [
    { status: 'PENDING', label: 'Order placed', body: 'Waiting for the vendor to accept.' },
    { status: 'ACCEPTED', label: 'Accepted by vendor', body: 'Being picked and packed.' },
    { status: 'SHIPPED', label: 'Shipped', body: 'On its way to you.' },
    { status: 'DELIVERED', label: 'Delivered', body: 'Arrived at your address.' },
];

export default async function OrderPage({ params, searchParams }: PageProps<'/account/orders/[id]'>) {
    const [{ id }, { placed }] = await Promise.all([params, searchParams]);
    let order: Order;
    try {
        order = await api<Order>(`/orders/${encodeURIComponent(id)}`);
    } catch (error) {
        if (error instanceof ApiError && (error.status === 404 || error.status === 403)) notFound();
        throw error;
    }
    const [vendors, pendingReviews, payments] = await Promise.all([
        Promise.all([...new Set(order.vendorOrders.map((v) => v.vendorId))].map((vid) => publicApi<{ id: string; name: string; slug: string }>(`/vendors/${vid}`, 300).catch(() => null))),
        api<{ productId: string }[]>('/reviews/pending'),
        publicApi<{ mode: 'stripe' | 'demo' | 'disabled' }>('/payments/config', 0).catch(() => ({ mode: 'disabled' as const })),
    ]);
    const vendorName = (vid: string) => vendors.find((v) => v?.id === vid)?.name ?? 'Vendor';
    const reviewable = new Set(pendingReviews.map((p) => p.productId));
    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
    const mode = payments.mode === 'stripe' && !publishableKey ? 'disabled' : payments.mode;
    const address = order.shippingSnapshot;

    return (
        <div>
            <Link href="/account/orders" className="text-sm text-brand hover:underline inline-flex items-center gap-1"><Icon name="chevronLeft" className="w-4 h-4" />All orders</Link>
            {placed && order.status !== 'PENDING' && (
                <div className="mt-4 p-4 rounded-lg bg-success-50 flex gap-3">
                    <Icon name="check" className="w-5 h-5 text-success flex-none" />
                    <div><p className="font-semibold">Thank you, your order is confirmed.</p><p className="text-sm text-ink-2">Each vendor has been notified and will update its shipment here.</p></div>
                </div>
            )}
            <div className="mt-4 flex flex-wrap items-end gap-4 justify-between">
                <div>
                    <h1 className="font-display text-4xl">Order <span className="font-mono text-3xl">{orderRef(order.id)}</span></h1>
                    <p className="mt-1 text-ink-3 text-sm">Placed {formatDateTime(order.createdAt)} · <StatusLabel status={order.status} orderLevel /></p>
                </div>
            </div>

            <div className="mt-8 grid xl:grid-cols-[minmax(0,1fr)_300px] gap-8 items-start">
                <div className="space-y-5">
                    {order.status === 'PENDING' && <PendingOrderActions orderId={order.id} total={order.total} mode={mode} publishableKey={publishableKey} />}
                    {order.vendorOrders.map((vo, i) => {
                        const reached = vo.status === 'CANCELLED' ? -1 : STEPS.findIndex((s) => s.status === vo.status);
                        return (
                            <section key={vo.id} className="panel overflow-hidden" aria-labelledby={`vo-${vo.id}`}>
                                <div className="panel-head">
                                    <h2 id={`vo-${vo.id}`} className="panel-title flex items-center gap-2"><Icon name="store" className="w-4 h-4 text-ink-3" />Shipment {i + 1} · {vendorName(vo.vendorId)}</h2>
                                    <StatusLabel status={vo.status} />
                                </div>
                                <div className="grid md:grid-cols-[minmax(0,1fr)_240px]">
                                    <ul className="divide-line">
                                        {vo.items.map((item) => (
                                            <li key={item.id} className="p-4 flex flex-wrap items-start gap-3">
                                                <div className="flex-1 min-w-[180px]">
                                                    <Link href={`/products/${item.productId}`} className="font-medium hover:underline">{item.productName}</Link>
                                                    {item.variantName && <p className="text-xs text-ink-3">{item.variantName}</p>}
                                                    <p className="text-xs text-ink-3 mt-0.5">Qty {item.quantity} · {money(item.unitPrice)} each</p>
                                                </div>
                                                <span className="font-semibold tabular">{money(item.unitPrice * item.quantity)}</span>
                                                {vo.status === 'DELIVERED' && reviewable.has(item.productId) && <div className="w-full"><ReviewButton productId={item.productId} productName={item.productName} /></div>}
                                            </li>
                                        ))}
                                    </ul>
                                    <ol className="p-4 border-t md:border-t-0 md:border-l border-line" aria-label="Tracking">
                                        {vo.status === 'CANCELLED' ? (
                                            <li className="text-sm text-ink-3 flex gap-2"><Icon name="x" className="w-4 h-4" />This shipment was cancelled.</li>
                                        ) : STEPS.map((s, idx) => (
                                            <li key={s.status} className="track-line step flex gap-3 pb-4 last:pb-0" data-state={idx < reached ? 'done' : idx === reached ? (idx === 3 ? 'done' : 'current') : 'todo'}>
                                                <span className="step-dot">{idx <= reached ? <Icon name="check" className="w-3.5 h-3.5" /> : idx + 1}</span>
                                                <span><span className={`block text-sm ${idx <= reached ? 'font-semibold' : 'text-ink-3'}`}>{s.label}</span>{idx === reached && <span className="block text-xs text-ink-3">{s.body}</span>}</span>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                                <div className="px-4 py-3 border-t border-line text-sm flex flex-wrap gap-x-6 gap-y-1 justify-end text-ink-2">
                                    <span>Items <b className="tabular">{money(vo.subtotal)}</b></span>
                                    <span>Delivery <b className="tabular">{vo.deliveryFee ? money(vo.deliveryFee) : 'Free'}</b></span>
                                </div>
                            </section>
                        );
                    })}
                </div>
                <aside className="space-y-4">
                    <div className="panel p-5 space-y-2 text-sm">
                        <h2 className="font-semibold">Summary</h2>
                        <div className="flex justify-between"><span className="text-ink-3">Items</span><span className="tabular">{money(order.itemsTotal)}</span></div>
                        <div className="flex justify-between"><span className="text-ink-3">Delivery</span><span className="tabular">{money(order.deliveryTotal)}</span></div>
                        <div className="flex justify-between pt-2 border-t border-line font-semibold"><span>Total</span><span className="tabular">{money(order.total)}</span></div>
                    </div>
                    <Link href={`/account/support/new?order=${order.id}`} className="panel p-4 flex items-center gap-3 text-sm hover:border-line-2">
                        <Icon name="message" className="w-5 h-5 text-brand" />
                        <span className="flex-1"><b className="block">Problem with this order?</b><span className="text-ink-3">Contact support - we&apos;ll have the order details already.</span></span>
                        <Icon name="chevronRight" className="w-4 h-4 text-ink-3" />
                    </Link>
                    {address && (
                        <div className="panel p-5 text-sm">
                            <h2 className="font-semibold">Delivering to</h2>
                            <p className="mt-2 text-ink-2">{address.label && <b className="block text-ink">{address.label}</b>}{address.line1}{address.line2 && <>, {address.line2}</>}<br />{address.city}, {address.state} {address.postalCode}</p>
                            {address.phone && <p className="mt-2 text-ink-3">{address.phone}</p>}
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}
