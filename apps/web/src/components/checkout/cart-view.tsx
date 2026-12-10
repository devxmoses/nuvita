'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../icon';
import { Shipments, Totals } from './shipments';
import { apiClient } from '@/lib/client';
import type { Address, Quote } from '@/lib/types';
import { RecentlyViewed } from '../home/recently-viewed';

export function CartView({ addresses }: { addresses: Address[] }) {
    const [addressId, setAddressId] = useState(addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id);
    const { data: quote, isLoading } = useQuery({
        queryKey: ['quote', addressId],
        queryFn: () => apiClient<Quote>(`/cart/quote${addressId ? `?addressId=${addressId}` : ''}`),
    });

    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-8">
            <h1 className="font-display text-4xl">Your cart</h1>
            {isLoading && <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8"><div className="skel h-64" /><div className="skel h-48" /></div>}
            {quote && quote.groups.length === 0 && (
                <div className="mt-8 panel p-12 text-center">
                    <span className="mx-auto w-14 h-14 rounded-full bg-sunk grid place-items-center text-ink-3"><Icon name="cart" className="w-6 h-6" /></span>
                    <p className="mt-4 font-semibold">Your cart is empty</p>
                    <Link href="/shop" className="btn btn-primary mt-5">Start shopping</Link>
                </div>
            )}
            {quote && quote.groups.length > 0 && (
                <div className="mt-8 grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8 items-start">
                    <div>
                        <div className="panel p-4 mb-4 flex flex-wrap items-center gap-3">
                            <Icon name="pin" className="w-5 h-5 text-brand" />
                            <label htmlFor="cart-address" className="text-sm font-medium">Delivering to</label>
                            {addresses.length ? (
                                <select id="cart-address" className="select select-sm w-auto flex-1 min-w-[200px]" value={addressId} onChange={(e) => setAddressId(e.target.value)}>
                                    {addresses.map((a) => <option key={a.id} value={a.id}>{a.label ? `${a.label} · ` : ''}{a.line1}, {a.city}</option>)}
                                </select>
                            ) : (
                                <Link href="/account/addresses?next=/cart" className="text-sm text-brand font-medium hover:underline">Add a delivery address</Link>
                            )}
                            <span className="text-xs text-ink-3 w-full sm:w-auto">{quote.groups.length} vendors · each ships separately</span>
                        </div>
                        <Shipments quote={quote} />
                    </div>
                    <div className="lg:sticky lg:top-[170px]">
                        <Totals quote={quote}>
                            <Link href={`/checkout${addressId ? `?address=${addressId}` : ''}`} className={`btn btn-primary btn-lg w-full ${quote.canCheckout ? '' : 'pointer-events-none opacity-50'}`} aria-disabled={!quote.canCheckout}>
                                Continue to checkout<Icon name="arrowRight" className="w-4 h-4" />
                            </Link>
                            {!quote.canCheckout && <p className="text-xs text-warning">Resolve the highlighted shipments to continue.</p>}
                        </Totals>
                    </div>
                </div>
            )}
            <RecentlyViewed />
        </div>
    );
}
