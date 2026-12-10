'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../icon';
import { money } from '@/lib/format';
import type { Market, Paginated, ProductCard } from '@/lib/types';

const POPULAR = ['dog food', 'layer pellets', 'tilapia feed', 'olive oil', 'magnesium', 'coffee beans', 'fertiliser', 'blood pressure monitor'];

// An ARIA combobox: suggestions as you type, arrow keys to move, Enter to open,
// Escape to close. Typing is debounced so a fast typist costs one request.
export function SearchBox({ markets, autoFocus = false, onDone }: { markets: Market[]; autoFocus?: boolean; onDone?: () => void }) {
    const router = useRouter();
    const params = useSearchParams();
    const [q, setQ] = useState(params.get('q') ?? '');
    const [market, setMarket] = useState(params.get('market') ?? '');
    const [results, setResults] = useState<ProductCard[]>([]);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(-1);
    const listId = useId();
    const formRef = useRef<HTMLFormElement>(null);

    useEffect(() => {
        const term = q.trim();
        if (term.length < 2) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            const query = new URLSearchParams({ q: term, limit: '6', sortBy: 'soldCount' });
            if (market) query.set('market', market);
            try {
                const response = await fetch(`/api/products?${query}`, { signal: controller.signal });
                if (response.ok) setResults(((await response.json()) as Paginated<ProductCard>).data);
            } catch { /* aborted */ }
        }, 180);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [q, market]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
                e.preventDefault();
                formRef.current?.querySelector('input')?.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const submit = (term = q) => {
        const query = new URLSearchParams();
        if (term.trim()) query.set('q', term.trim());
        if (market) query.set('market', market);
        setOpen(false);
        onDone?.();
        router.push(`/shop?${query}`);
    };

    // results from an earlier, longer query are ignored once the box is short again
    const suggestions: { term?: string; product?: ProductCard }[] = q.trim().length < 2 ? POPULAR.map((term) => ({ term })) : results.map((p) => ({ product: p }));

    return (
        <form ref={formRef} role="search" className="relative" onSubmit={(e) => { e.preventDefault(); if (active >= 0 && results[active] && q.trim().length >= 2) { router.push(`/products/${results[active].id}`); setOpen(false); onDone?.(); } else submit(); }}>
            <div className="flex h-11 rounded-md border border-line-2 bg-surface focus-within:border-brand focus-within:ring-[3px] focus-within:ring-brand-100 transition">
                <label className="sr-only" htmlFor={`${listId}-scope`}>Search in</label>
                <select id={`${listId}-scope`} value={market} onChange={(e) => setMarket(e.target.value)}
                    className="hidden sm:block w-[118px] flex-none truncate bg-sunk/70 text-sm font-medium text-ink-2 pl-3 pr-2 rounded-l-md border-r border-line cursor-pointer focus:outline-none">
                    <option value="">All</option>
                    {markets.map((m) => <option key={m.id} value={m.slug}>{m.shortName ?? m.name}</option>)}
                </select>
                <input
                    type="search" autoComplete="off" autoFocus={autoFocus} value={q}
                    onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
                    onFocus={() => setOpen(true)}
                    onBlur={() => setTimeout(() => setOpen(false), 150)}
                    onKeyDown={(e) => {
                        if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, suggestions.length - 1)); }
                        if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
                        if (e.key === 'Escape') setOpen(false);
                    }}
                    className="flex-1 min-w-0 px-3 text-[15px] bg-transparent focus:outline-none placeholder:text-[#8a928e]"
                    placeholder="Search products, brands and vendors"
                    role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId} aria-label="Search Nuvita"
                    aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                />
                <kbd className="hidden lg:block self-center mr-2" aria-hidden="true">/</kbd>
                <button className="px-4 text-ink-2 hover:text-brand border-l border-line" aria-label="Submit search"><Icon name="search" /></button>
            </div>
            {open && suggestions.length > 0 && (
                <ul id={listId} role="listbox" aria-label="Search suggestions" className="popover left-0 right-0 top-[calc(100%+6px)] max-h-[70vh] overflow-auto py-2">
                    {q.trim().length < 2 && <li className="px-4 pt-1 pb-2 text-2xs font-semibold uppercase tracking-wider text-ink-3">Popular searches</li>}
                    {suggestions.map((s, i) => (
                        <li key={s.term ?? s.product!.id} id={`${listId}-${i}`} role="option" aria-selected={active === i}
                            className={`px-2 ${active === i ? 'bg-sunk' : ''}`}
                            onMouseDown={(e) => { e.preventDefault(); if (s.term) { setQ(s.term); submit(s.term); } else { router.push(`/products/${s.product!.id}`); setOpen(false); onDone?.(); } }}>
                            {s.term ? (
                                <span className="flex items-center gap-3 px-2 py-2 text-sm cursor-pointer rounded-md hover:bg-sunk"><Icon name="search" className="w-4 h-4 text-ink-3" />{s.term}</span>
                            ) : (
                                <span className="flex items-center gap-3 px-2 py-2 cursor-pointer rounded-md hover:bg-sunk">
                                    <span className="w-10 h-10 rounded-md bg-sunk overflow-hidden flex-none">
                                        {s.product!.images[0]?.url && <img src={s.product!.images[0].url} alt="" className="w-full h-full object-cover" />}
                                    </span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-sm font-medium truncate">{s.product!.name}</span>
                                        <span className="block text-2xs text-ink-3 truncate">{s.product!.vendor.name}</span>
                                    </span>
                                    <span className="text-sm font-semibold tabular">{money(s.product!.price)}</span>
                                </span>
                            )}
                        </li>
                    ))}
                    {q.trim().length >= 2 && (
                        <li className="px-2 pt-1 border-t border-line mt-1">
                            <button type="submit" className="w-full text-left px-2 py-2 text-sm font-medium text-brand hover:underline">See all results for “{q.trim()}”</button>
                        </li>
                    )}
                </ul>
            )}
        </form>
    );
}
