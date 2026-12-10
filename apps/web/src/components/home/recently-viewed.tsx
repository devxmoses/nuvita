'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useMounted, useRecentlyViewed } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { Paginated, ProductCard } from '@/lib/types';

export function RecentlyViewed({ title = 'Recently viewed', exclude }: { title?: string; exclude?: string }) {
    const mounted = useMounted();
    const { ids, clear } = useRecentlyViewed();
    const wanted = ids.filter((id) => id !== exclude).slice(0, 8);
    const { data } = useQuery({
        queryKey: ['products', 'ids', wanted],
        queryFn: async () => {
            const query = new URLSearchParams({ limit: String(wanted.length) });
            wanted.forEach((id) => query.append('ids', id));
            const response = await fetch(`/api/products?${query}`);
            return ((await response.json()) as Paginated<ProductCard>).data;
        },
        enabled: mounted && wanted.length > 0,
    });
    if (!mounted || wanted.length === 0 || !data?.length) return null;
    // keep the viewing order, newest first, not the API's order
    const ordered = wanted.map((id) => data.find((p) => p.id === id)).filter(Boolean) as ProductCard[];

    return (
        <section className="max-w-shell mx-auto px-4 md:px-6 mt-16" aria-labelledby="recent-h">
            <div className="flex items-end justify-between gap-4">
                <h2 id="recent-h" className="text-xl font-semibold">{title}</h2>
                <button type="button" onClick={clear} className="text-sm text-ink-3 hover:text-ink underline underline-offset-4">Clear history</button>
            </div>
            <ul className="hscroll mt-5 auto-cols-[40%] sm:auto-cols-[23%] lg:auto-cols-[calc((100%-112px)/8)]">
                {ordered.map((p) => (
                    <li key={p.id}>
                        <Link href={`/products/${p.id}`} className="group block">
                            <span className="block aspect-square rounded-lg overflow-hidden bg-sunk border border-line">
                                {p.images[0]?.url && <img src={p.images[0].url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />}
                            </span>
                            <span className="mt-2 block text-[13px] leading-snug clamp-2 group-hover:text-brand">{p.name}</span>
                            <span className="block text-sm font-semibold tabular mt-0.5">{money(p.price)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}
