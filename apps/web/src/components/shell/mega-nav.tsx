'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icon';
import type { Market, NavCategory } from '@/lib/types';

// The markets row under the header. Each market opens a mega-menu of its
// categories and their subcategories; featured categories (Poultry, Fishery)
// get their own entry in the row. Opens on hover and on click, closes on
// Escape and outside click, and is fully keyboard reachable.
export function MegaNav({ markets }: { markets: Market[] }) {
    const [open, setOpen] = useState<string | null>(null);
    const ref = useRef<HTMLUListElement>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
        const onClick = (e: MouseEvent) => {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
        };
        document.addEventListener('keydown', onKey);
        document.addEventListener('click', onClick);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('click', onClick);
        };
    }, []);

    const hover = (id: string | null) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setOpen(id), id ? 80 : 160);
    };

    const featured = markets.flatMap((m) => m.categories.filter((c) => c.featured));

    const item = (id: string, label: string, panel: React.ReactNode, width: string) => (
        <li key={id} className="relative" onMouseEnter={() => hover(id)} onMouseLeave={() => hover(null)}>
            <button
                type="button"
                className="h-11 px-2 lg:px-3 inline-flex items-center gap-1 lg:gap-1.5 whitespace-nowrap font-medium text-ink-2 hover:text-ink aria-expanded:text-ink"
                aria-expanded={open === id}
                aria-controls={`mega-${id}`}
                onClick={() => setOpen(open === id ? null : id)}
            >
                {label}
                <Icon name="chevronDown" className="w-3.5 h-3.5 opacity-60" />
            </button>
            {open === id && (
                <div id={`mega-${id}`} className={`popover top-full left-0 mt-px p-5 ${width}`} onClick={() => setOpen(null)}>
                    {panel}
                </div>
            )}
        </li>
    );

    return (
        <ul ref={ref} className="max-w-shell mx-auto px-4 lg:px-6 h-11 flex items-center gap-0.5 lg:gap-1 text-sm">
            {markets.map((market) => (
                <FragmentWithFeatured key={market.id}>
                    {item(market.slug, market.name, <MarketPanel market={market} />, 'w-[640px]')}
                    {market.slug === 'livestock-farm' &&
                        featured.map((c) => item(c.slug, c.name, <CategoryPanel category={c} />, 'w-[360px]'))}
                </FragmentWithFeatured>
            ))}
            <li className="ml-auto">
                <Link className="h-11 px-2 lg:px-3 inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-accent-700 hover:text-ink" href="/shop?deals=1">
                    <Icon name="tag" className="w-4 h-4" />Deals
                </Link>
            </li>
            <li className="hidden lg:block">
                <Link className="h-11 px-3 inline-flex items-center whitespace-nowrap font-medium text-ink-2 hover:text-ink" href="/vendors">Vendors</Link>
            </li>
            <li className="hidden lg:block">
                <Link className="h-11 px-3 inline-flex items-center whitespace-nowrap font-medium text-ink-2 hover:text-ink" href="/shop?sort=new">New in</Link>
            </li>
        </ul>
    );
}

function FragmentWithFeatured({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

function MarketPanel({ market }: { market: Market }) {
    return (
        <div className="grid grid-cols-[1fr_200px] gap-6">
            <div className="grid grid-cols-2 gap-x-6 gap-y-5">
                {market.categories.map((c) => (
                    <div key={c.id}>
                        <Link href={`/shop?category=${c.slug}`} className="font-semibold text-ink hover:text-brand">{c.name}</Link>
                        <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                            {c.children.map((s) => (
                                <li key={s.id}><Link className="hover:text-ink hover:underline underline-offset-2" href={`/shop?category=${s.slug}`}>{s.name}</Link></li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
            <Link href={`/shop?market=${market.slug}`} className="group block rounded-lg overflow-hidden border border-line self-start">
                <div className="aspect-[4/3] bg-sunk overflow-hidden">
                    {market.imageUrl && <img src={market.imageUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />}
                </div>
                <div className="p-3">
                    <p className="text-2xs uppercase tracking-wider text-ink-3 font-semibold">{market.name}</p>
                    <p className="text-sm mt-1 text-ink-2 clamp-2">{market.blurb}</p>
                    <p className="text-sm font-semibold mt-2 text-brand inline-flex items-center gap-1">Shop all <Icon name="arrowRight" className="w-3.5 h-3.5" /></p>
                </div>
            </Link>
        </div>
    );
}

function CategoryPanel({ category }: { category: NavCategory }) {
    return (
        <div>
            <Link href={`/shop?category=${category.slug}`} className="font-semibold text-ink hover:text-brand">All {category.name.toLowerCase()}</Link>
            <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                {category.children.map((s) => (
                    <li key={s.id}><Link className="hover:text-ink hover:underline underline-offset-2" href={`/shop?category=${s.slug}`}>{s.name}</Link></li>
                ))}
            </ul>
        </div>
    );
}
