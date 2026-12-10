'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Icon } from '../icon';
import { Stars } from '../stars';
import { list, one, shopHref, type ShopSearch } from './params';
import type { CategoryFilter, Facets, Market } from '@/lib/types';

interface Props {
    search: ShopSearch;
    facets: Facets;
    filters: CategoryFilter[];
    scope: { market?: Market; tree?: { id: string; name: string; slug: string; active: boolean; children?: { id: string; name: string; slug: string; active: boolean }[] }[] };
}

// The listing sidebar. Every control navigates to a new URL, so the server
// renders the filtered page; useTransition keeps the old results on screen
// (dimmed) until the new ones arrive instead of flashing a blank page.
export function Filters({ search, facets, filters, scope }: Props) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const go = (href: string) => startTransition(() => router.push(href, { scroll: false }));
    const attrs = list(search.attrs);
    const brands = list(search.brands);

    const toggleAttr = (key: string, value: string) => {
        const pair = `${key}:${value}`;
        go(shopHref(search, { attrs: attrs.includes(pair) ? attrs.filter((a) => a !== pair) : [...attrs, pair] }));
    };

    // the category's own facets first, then any other attribute keys the scope has
    const groups = [
        ...filters.map((f) => ({ key: f.key, label: f.label, options: f.options })),
        ...Object.keys(facets.attributes)
            .filter((key) => !filters.some((f) => f.key === key) && filters.length === 0 && ['diet', 'species', 'form'].includes(key))
            .map((key) => ({ key, label: key === 'diet' ? 'Dietary' : key === 'species' ? 'Species' : 'Form', options: facets.attributes[key].map((v) => v.value) })),
    ];

    return (
        <div className={`space-y-6 transition-opacity ${pending ? 'opacity-60' : ''}`} aria-busy={pending}>
            {scope.tree && scope.tree.length > 0 && (
                <Group title={scope.market ? scope.market.name : 'Category'}>
                    <ul className="space-y-0.5 text-sm">
                        {scope.tree.map((c) => (
                            <li key={c.id}>
                                <Link href={shopHref(search, { category: c.slug, market: null, attrs: null })} scroll={false}
                                    className={`block py-1 hover:text-brand ${c.active ? 'font-semibold text-brand' : 'text-ink-2'}`}>{c.name}</Link>
                                {c.children && c.children.length > 0 && (
                                    <ul className="pl-3 border-l border-line ml-1 my-1 space-y-0.5">
                                        {c.children.map((s) => (
                                            <li key={s.id}>
                                                <Link href={shopHref(search, { category: s.slug, market: null })} scroll={false}
                                                    className={`block py-0.5 hover:text-brand ${s.active ? 'font-semibold text-brand' : 'text-ink-3'}`}>{s.name}</Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                    </ul>
                </Group>
            )}

            {groups.map((group) => {
                const counts = new Map((facets.attributes[group.key] ?? []).map((v) => [v.value, v.count]));
                return (
                    <Group key={group.key} title={group.label}>
                        {group.options.map((option) => {
                            const checked = attrs.includes(`${group.key}:${option}`);
                            const count = counts.get(option) ?? 0;
                            return (
                                <label key={option} className={`flex items-center gap-2.5 py-1 text-sm cursor-pointer ${count === 0 && !checked ? 'opacity-50' : ''}`}>
                                    <input type="checkbox" className="check" checked={checked} disabled={count === 0 && !checked} onChange={() => toggleAttr(group.key, option)} />
                                    <span className="flex-1">{option}</span>
                                    <span className="text-xs text-ink-3 tabular">{count}</span>
                                </label>
                            );
                        })}
                    </Group>
                );
            })}

            <PriceRange search={search} facets={facets} onApply={go} />

            <Group title="Customer rating">
                {[4.5, 4, 0].map((r) => (
                    <label key={r} className="flex items-center gap-2.5 py-1 text-sm cursor-pointer">
                        <input type="radio" className="radio" name="rating" checked={(Number(one(search.rating)) || 0) === r}
                            onChange={() => go(shopHref(search, { rating: r ? String(r) : null }))} />
                        {r ? <><Stars rating={r} /><span>{r}+</span></> : <span>Any rating</span>}
                    </label>
                ))}
            </Group>

            {facets.brands.length > 0 && (
                <Group title="Brand">
                    {facets.brands.slice(0, 12).map((b) => {
                        const checked = brands.includes(b.value);
                        return (
                            <label key={b.value} className="flex items-center gap-2.5 py-1 text-sm cursor-pointer">
                                <input type="checkbox" className="check" checked={checked}
                                    onChange={() => go(shopHref(search, { brands: checked ? brands.filter((x) => x !== b.value) : [...brands, b.value] }))} />
                                <span className="flex-1">{b.value}</span>
                                <span className="text-xs text-ink-3 tabular">{b.count}</span>
                            </label>
                        );
                    })}
                </Group>
            )}

            <Group title="Availability">
                <label className="flex items-center justify-between gap-2 py-1 text-sm cursor-pointer">
                    <span>In stock only</span>
                    <input type="checkbox" className="switch" checked={one(search.instock) === '1'} onChange={(e) => go(shopHref(search, { instock: e.target.checked ? '1' : null }))} />
                </label>
                <label className="flex items-center justify-between gap-2 py-1 text-sm cursor-pointer">
                    <span>On offer</span>
                    <input type="checkbox" className="switch" checked={one(search.deals) === '1'} onChange={(e) => go(shopHref(search, { deals: e.target.checked ? '1' : null }))} />
                </label>
            </Group>
        </div>
    );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <fieldset className="border-b border-line pb-5 last:border-0">
            <legend className="text-sm font-semibold mb-2">{title}</legend>
            {children}
        </fieldset>
    );
}

function PriceRange({ search, facets, onApply }: { search: ShopSearch; facets: Facets; onApply: (href: string) => void }) {
    const [min, setMin] = useState(one(search.min) ?? '');
    const [max, setMax] = useState(one(search.max) ?? '');
    const lo = facets.price ? Math.floor(facets.price.min / 100) : 0;
    const hi = facets.price ? Math.ceil(facets.price.max / 100) : 0;
    return (
        <Group title="Price">
            <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); onApply(shopHref(search, { min: min || null, max: max || null })); }}>
                <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-3">$</span>
                    <label className="sr-only" htmlFor="pmin">Minimum price</label>
                    <input id="pmin" inputMode="decimal" className="input input-sm pl-6" placeholder={String(lo)} value={min} onChange={(e) => setMin(e.target.value)} />
                </div>
                <span className="text-ink-3">–</span>
                <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-3">$</span>
                    <label className="sr-only" htmlFor="pmax">Maximum price</label>
                    <input id="pmax" inputMode="decimal" className="input input-sm pl-6" placeholder={String(hi)} value={max} onChange={(e) => setMax(e.target.value)} />
                </div>
                <button className="btn btn-secondary btn-sm btn-icon" aria-label="Apply price range"><Icon name="chevronRight" className="w-4 h-4" /></button>
            </form>
        </Group>
    );
}

export function MobileFilters(props: Props & { activeCount: number }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button type="button" className="btn btn-secondary btn-sm lg:hidden" onClick={() => setOpen(true)}>
                <Icon name="sliders" className="w-4 h-4" />Filters{props.activeCount > 0 && <span className="badge badge-brand">{props.activeCount}</span>}
            </button>
            {open && (
                <>
                    <div className="overlay is-open" onClick={() => setOpen(false)} aria-hidden="true" />
                    <aside className="drawer drawer-left is-open !w-[min(360px,100vw)]" aria-label="Filters">
                        <div className="flex items-center justify-between px-4 h-14 border-b border-line">
                            <h2 className="font-semibold">Filters</h2>
                            <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label="Close filters"><Icon name="x" /></button>
                        </div>
                        <div className="flex-1 overflow-auto p-4"><Filters {...props} /></div>
                        <div className="p-4 border-t border-line"><button type="button" className="btn btn-primary w-full" onClick={() => setOpen(false)}>Show results</button></div>
                    </aside>
                </>
            )}
        </>
    );
}

export function SortSelect({ search, sorts }: { search: ShopSearch; sorts: readonly { value: string; label: string }[] }) {
    const router = useRouter();
    return (
        <>
            <label htmlFor="sort" className="text-sm text-ink-3 hidden sm:block">Sort</label>
            <select id="sort" className="select select-sm w-auto" value={one(search.sort) ?? 'popular'}
                onChange={(e) => router.push(shopHref(search, { sort: e.target.value === 'popular' ? null : e.target.value }), { scroll: false })}>
                {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
        </>
    );
}
