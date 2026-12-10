'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icon } from '../icon';
import { Shipments, Totals } from './shipments';
import { AddressForm } from './address-form';
import { PayOrder, type PaymentMode } from './payment';
import { apiClient } from '@/lib/client';
import { money, orderRef } from '@/lib/format';
import type { Address, Order, Quote } from '@/lib/types';

// Checkout in three steps on one page:
//   1. where it goes (saved address, or a new one)
//   2. review each vendor's shipment, priced for that address
//   3. place the order (the API recomputes everything in one transaction), then pay
export function Checkout({ addresses: initial, initialAddressId, mode, publishableKey }: {
    addresses: Address[]; initialAddressId?: string; mode: PaymentMode; publishableKey: string;
}) {
    const router = useRouter();
    const queryClient = useQueryClient();
    const [addresses, setAddresses] = useState(initial);
    const [addressId, setAddressId] = useState(initialAddressId ?? initial.find((a) => a.isDefault)?.id ?? initial[0]?.id);
    const [adding, setAdding] = useState(initial.length === 0);
    const [order, setOrder] = useState<Order | null>(null);
    const [placing, setPlacing] = useState(false);
    const [error, setError] = useState('');

    const { data: quote } = useQuery({
        queryKey: ['quote', addressId],
        queryFn: () => apiClient<Quote>(`/cart/quote${addressId ? `?addressId=${addressId}` : ''}`),
        enabled: !order,
    });

    const placeOrder = async () => {
        if (!addressId) return;
        setPlacing(true);
        setError('');
        try {
            const created = await apiClient<Order>('/orders', { method: 'POST', body: { shippingAddressId: addressId } });
            setOrder(created);
            queryClient.invalidateQueries({ queryKey: ['cart'] });
        } catch (e) {
            setError((e as Error).message);
            queryClient.invalidateQueries({ queryKey: ['quote'] });
        } finally {
            setPlacing(false);
        }
    };

    const step = order ? 3 : 2;
    const done = () => router.push(`/account/orders/${order!.id}?placed=1`);

    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-8">
            <div className="flex items-center justify-between gap-4">
                <h1 className="font-display text-4xl">Checkout</h1>
                <Link href="/cart" className="text-sm text-brand hover:underline">Back to cart</Link>
            </div>
            <ol className="mt-6 flex items-center gap-3 text-sm" aria-label="Checkout progress">
                {['Delivery', 'Review shipments', 'Payment'].map((label, i) => (
                    <li key={label} className="step flex items-center gap-2" data-state={i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo'}>
                        <span className="step-dot">{i + 1 < step ? <Icon name="check" className="w-3.5 h-3.5" /> : i + 1}</span>
                        <span className={i + 1 === step ? 'font-semibold' : 'text-ink-3'}>{label}</span>
                        {i < 2 && <span className="w-8 h-px bg-line-2 mx-1" aria-hidden="true" />}
                    </li>
                ))}
            </ol>

            <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_380px] gap-8 items-start">
                <div className="space-y-6">
                    <section className="panel" aria-labelledby="co-addr">
                        <div className="panel-head"><h2 id="co-addr" className="panel-title">1. Delivery address</h2>
                            {!order && !adding && <button type="button" className="text-sm text-brand hover:underline" onClick={() => setAdding(true)}>Add new</button>}
                        </div>
                        <div className="p-4">
                            {adding ? (
                                <AddressForm onCancel={addresses.length ? () => setAdding(false) : undefined} onSaved={(a) => { setAddresses([...addresses, a]); setAddressId(a.id); setAdding(false); }} />
                            ) : (
                                <div className="grid sm:grid-cols-2 gap-3">
                                    {addresses.map((a) => (
                                        <label key={a.id} className={`option-card ${order ? 'pointer-events-none opacity-70' : ''}`}>
                                            <input type="radio" className="radio mt-0.5" name="address" checked={a.id === addressId} onChange={() => setAddressId(a.id)} disabled={Boolean(order)} />
                                            <span className="text-sm">
                                                <span className="font-semibold block">{a.label ?? 'Address'}{a.isDefault && <span className="badge badge-brand ml-2">Default</span>}</span>
                                                <span className="text-ink-2 block mt-1">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</span>
                                                <span className="text-ink-2 block">{a.city}, {a.state} {a.postalCode}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                            )}
                        </div>
                    </section>

                    <section aria-labelledby="co-ship">
                        <h2 id="co-ship" className="font-semibold mb-3">2. Shipments</h2>
                        {quote ? <Shipments quote={quote} editable={!order} /> : <div className="skel h-48" />}
                    </section>

                    {order && (
                        <section className="panel" aria-labelledby="co-pay">
                            <div className="panel-head"><h2 id="co-pay" className="panel-title">3. Payment</h2><span className="font-mono text-xs text-ink-3">{orderRef(order.id)}</span></div>
                            <div className="p-4 space-y-4">
                                <p className="text-sm text-ink-2 flex items-center gap-2"><Icon name="check" className="w-4 h-4 text-success" />Order placed: {order.vendorOrders.length} {order.vendorOrders.length === 1 ? 'shipment' : 'shipments'}, stock reserved.</p>
                                <PayOrder orderId={order.id} total={order.total} mode={mode} publishableKey={publishableKey} onPaid={done} />
                                {mode === 'disabled' && <Link href={`/account/orders/${order.id}`} className="btn btn-secondary w-full">View order</Link>}
                            </div>
                        </section>
                    )}
                </div>

                <div className="lg:sticky lg:top-[170px]">
                    {quote && (
                        <Totals quote={order ? { ...quote, itemsTotal: order.itemsTotal, deliveryTotal: order.deliveryTotal, total: order.total } : quote}>
                            {error && <p role="alert" className="text-sm text-danger flex gap-1.5"><Icon name="alert" className="w-4 h-4 flex-none mt-0.5" />{error}</p>}
                            {!order && (
                                <button type="button" className="btn btn-primary btn-lg w-full" disabled={!quote.canCheckout || adding} aria-busy={placing} onClick={placeOrder}>
                                    Place order · {money(quote.total)}
                                </button>
                            )}
                            {!order && !quote.canCheckout && quote.groups.length > 0 && <p className="text-xs text-warning">Resolve the highlighted shipments to continue: each must deliver to this address and have its items in stock.</p>}
                            {quote.groups.length === 0 && !order && <Link href="/shop" className="btn btn-secondary w-full">Your cart is empty - keep shopping</Link>}
                        </Totals>
                    )}
                </div>
            </div>
        </div>
    );
}
