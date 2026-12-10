'use client';

import Link from 'next/link';
import { Icon } from '../icon';
import { QtyStepper } from '../qty-stepper';
import { useUpdateCartLine } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { Quote } from '@/lib/types';

// One panel per vendor shipment, as the prototype's cart: each vendor's items,
// its delivery fee for the chosen address, and any problem stopping checkout.
export function Shipments({ quote, editable = true }: { quote: Quote; editable?: boolean }) {
    const update = useUpdateCartLine();
    return (
        <div className="space-y-4">
            {quote.groups.map((group, i) => (
                <section key={group.vendor.id} className={`panel overflow-hidden ${group.deliverable === false ? 'border-warning/60' : ''}`} aria-labelledby={`ship-${i}`}>
                    <div className="panel-head bg-sunk/40">
                        <div>
                            <h3 id={`ship-${i}`} className="panel-title flex items-center gap-2">
                                <Icon name="store" className="w-4 h-4 text-ink-3" />Shipment {i + 1} · <Link href={`/vendors/${group.vendor.slug}`} className="hover:underline">{group.vendor.name}</Link>
                            </h3>
                            {group.vendor.city && <p className="text-2xs text-ink-3 mt-0.5 ml-6">Ships from {group.vendor.city}</p>}
                        </div>
                        <DeliveryLabel group={group} />
                    </div>
                    {group.deliverable === false && (
                        <div className="px-4 py-3 bg-warning-50 text-sm flex gap-2">
                            <Icon name="alert" className="w-4 h-4 text-warning flex-none mt-0.5" />
                            <p><b>{group.vendor.name}</b> doesn&apos;t deliver to {quote.address?.city}. Choose another address, or remove these items to check out the rest.</p>
                        </div>
                    )}
                    <ul className="divide-line">
                        {group.items.map((line) => {
                            const problem = group.problems.find((p) => p.itemId === line.id);
                            return (
                                <li key={line.id} className="p-4 flex gap-4">
                                    <Link href={`/products/${line.productId}`} className="w-20 h-20 rounded-md bg-sunk overflow-hidden flex-none">
                                        {line.product.images[0]?.url && <img src={line.product.images[0].url} alt="" className="w-full h-full object-cover" />}
                                    </Link>
                                    <div className="flex-1 min-w-0">
                                        <Link href={`/products/${line.productId}`} className="font-medium leading-snug hover:underline clamp-2">{line.product.name}</Link>
                                        {line.variant && <p className="text-xs text-ink-3 mt-0.5">{line.variant.name}</p>}
                                        <p className="text-xs text-ink-3 mt-0.5">{money(line.variant?.price ?? line.product.price)} each</p>
                                        {problem && (
                                            <p className="mt-1 text-xs text-danger font-medium">
                                                {problem.reason === 'stock' && problem.available ? `Only ${problem.available} left - lower the quantity` : problem.reason === 'stock' ? 'Out of stock - remove it to continue' : 'No longer available - remove it to continue'}
                                            </p>
                                        )}
                                        {editable && (
                                            <div className="mt-2 flex items-center gap-3">
                                                <QtyStepper value={line.quantity} label={line.product.name} disabled={update.isPending}
                                                    onChange={(quantity) => update.mutate({ itemId: line.id, quantity })} />
                                                <button type="button" className="text-xs text-ink-3 hover:text-danger underline underline-offset-2" onClick={() => update.mutate({ itemId: line.id, quantity: 0 })}>Remove</button>
                                            </div>
                                        )}
                                        {!editable && <p className="text-xs text-ink-3 mt-1">Qty {line.quantity}</p>}
                                    </div>
                                    <span className="font-semibold tabular">{money((line.variant?.price ?? line.product.price) * line.quantity)}</span>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="px-4 py-3 border-t border-line flex justify-between text-sm">
                        <span className="text-ink-3">Shipment subtotal</span>
                        <span className="font-semibold tabular">{money(group.subtotal)}</span>
                    </div>
                </section>
            ))}
        </div>
    );
}

function DeliveryLabel({ group }: { group: Quote['groups'][number] }) {
    if (group.deliverable === null) return <span className="text-xs text-ink-3">Add an address to price delivery</span>;
    if (!group.delivery) return <span className="badge badge-warning"><Icon name="alert" className="w-3 h-3" />No delivery here</span>;
    return (
        <span className="text-xs text-ink-2 flex items-center gap-1.5">
            <Icon name="truck" className="w-4 h-4 text-brand" />
            {group.delivery.fee === 0 ? <b className="text-success">Free delivery</b> : <>Delivery <b className="tabular">{money(group.delivery.fee)}</b></>}
        </span>
    );
}

export function Totals({ quote, children }: { quote: Quote; children?: React.ReactNode }) {
    const shipments = quote.groups.filter((g) => g.deliverable !== false).length;
    return (
        <div className="panel p-5 space-y-3">
            <h2 className="font-semibold">Order summary</h2>
            <div className="flex justify-between text-sm"><span className="text-ink-2">Items ({quote.itemCount})</span><span className="tabular">{money(quote.itemsTotal)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-ink-2">Delivery ({shipments} {shipments === 1 ? 'shipment' : 'shipments'})</span><span className="tabular">{quote.address ? money(quote.deliveryTotal) : '—'}</span></div>
            <div className="flex justify-between pt-3 border-t border-line text-lg font-semibold"><span>Total</span><span className="tabular">{money(quote.total)}</span></div>
            <p className="text-2xs text-ink-3">Prices are confirmed when you place the order. Each vendor is paid only after delivery.</p>
            {children}
        </div>
    );
}
