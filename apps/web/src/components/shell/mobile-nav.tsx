'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon, type IconName } from '../icon';
import { SearchBox } from './search-box';
import { Portal } from '../portal';
import type { Market } from '@/lib/types';

export function MobileNav({ markets, deliveringTo }: { markets: Market[]; deliveringTo?: string }) {
    const [open, setOpen] = useState(false);
    const [searching, setSearching] = useState(false);
    return (
        <>
            <div className="md:hidden px-4 pb-3 -mt-1 flex gap-2">
                <button type="button" onClick={() => setSearching(true)} className="flex-1 h-11 flex items-center gap-2.5 px-3 rounded-md border border-line-2 bg-sunk/60 text-left text-[15px] text-[#8a928e]">
                    <Icon name="search" className="w-5 h-5 text-ink-3 flex-none" />Search products, brands and vendors
                </button>
                <button type="button" className="btn btn-ghost btn-icon h-11 w-11" onClick={() => setOpen(true)} aria-label="Open menu"><Icon name="menu" /></button>
            </div>
            {searching && (
                <Portal>
                <div className="fixed inset-0 z-50 bg-surface flex flex-col" role="dialog" aria-modal="true" aria-label="Search">
                    <div className="flex items-center gap-2 p-3 border-b border-line">
                        <button type="button" className="btn btn-ghost btn-icon" onClick={() => setSearching(false)} aria-label="Close search"><Icon name="chevronLeft" /></button>
                        <div className="flex-1"><SearchBox markets={markets} autoFocus onDone={() => setSearching(false)} /></div>
                    </div>
                </div>
                </Portal>
            )}
            <Portal>
            <div className={`overlay ${open ? 'is-open' : 'pointer-events-none'}`} onClick={() => setOpen(false)} aria-hidden="true" />
            <aside className={`drawer drawer-left !w-[min(340px,100vw)] ${open ? 'is-open' : ''}`} aria-label="Menu" inert={!open}>
                <div className="flex items-center justify-between px-4 h-14 border-b border-line">
                    <span className="font-display text-xl font-semibold">Nuvita</span>
                    <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="x" /></button>
                </div>
                <div className="flex-1 overflow-auto" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); }}>
                    {deliveringTo && (
                        <Link href="/account/addresses" className="w-full flex items-center gap-3 px-4 py-3 bg-brand-50 text-sm">
                            <Icon name="pin" className="w-4 h-4 text-brand" /><span>Delivering to <b>{deliveringTo}</b></span>
                            <Icon name="chevronRight" className="w-4 h-4 ml-auto text-ink-3" />
                        </Link>
                    )}
                    {markets.map((m) => (
                        <details key={m.id} className="border-b border-line group">
                            <summary className="list-none flex items-center gap-3 px-4 h-14 cursor-pointer font-semibold">
                                <span className="w-8 h-8 rounded-md grid place-items-center bg-sunk text-ink-2"><Icon name={(m.icon ?? 'leaf') as IconName} className="w-4 h-4" /></span>
                                {m.name}
                                <Icon name="chevronDown" className="w-4 h-4 ml-auto text-ink-3 group-open:rotate-180 transition" />
                            </summary>
                            <ul className="pb-3 pl-[60px] pr-4 space-y-1">
                                <li><Link className="block py-2 text-sm font-medium text-brand" href={`/shop?market=${m.slug}`}>All {m.name}</Link></li>
                                {m.categories.map((c) => <li key={c.id}><Link className="block py-2 text-sm text-ink-2" href={`/shop?category=${c.slug}`}>{c.name}</Link></li>)}
                            </ul>
                        </details>
                    ))}
                    <ul className="p-2 text-sm">
                        <li><Link className="side-link" href="/shop?deals=1"><Icon name="tag" className="w-4 h-4" />Deals</Link></li>
                        <li><Link className="side-link" href="/vendors"><Icon name="store" className="w-4 h-4" />Vendors</Link></li>
                        <li><Link className="side-link" href="/account/orders"><Icon name="truck" className="w-4 h-4" />Track an order</Link></li>
                        <li><Link className="side-link" href="/vendor"><Icon name="wallet" className="w-4 h-4" />Sell on Nuvita</Link></li>
                    </ul>
                </div>
            </aside>
            </Portal>
        </>
    );
}
