'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '../icon';
import { QuickAdd, WishButton } from '../product-actions';
import { useMounted, useWishlist } from '@/lib/hooks';
import { money } from '@/lib/format';
import type { Paginated, ProductCard } from '@/lib/types';

export function Wishlist() {
    const mounted = useMounted();
    const { ids } = useWishlist();
    const { data, isLoading } = useQuery({
        queryKey: ['products', 'wishlist', ids],
        queryFn: async () => {
            const query = new URLSearchParams({ limit: '100' });
            ids.forEach((id) => query.append('ids', id));
            return ((await (await fetch(`/api/products?${query}`)).json()) as Paginated<ProductCard>).data;
        },
        enabled: mounted && ids.length > 0,
    });
    if (!mounted || (ids.length > 0 && isLoading)) return <div className="mt-6 skel h-40" />;
    if (ids.length === 0 || !data?.length) {
        return (
            <div className="mt-6 panel p-10 text-center">
                <Icon name="heart" className="w-8 h-8 mx-auto text-ink-3" />
                <p className="mt-3 font-semibold">Nothing saved yet</p>
                <p className="mt-1 text-sm text-ink-3">Tap the heart on any product to keep it here.</p>
                <Link href="/shop" className="btn btn-primary mt-4">Browse products</Link>
            </div>
        );
    }
    return (
        <ul className="mt-6 grid sm:grid-cols-2 gap-3">
            {data.map((p) => (
                <li key={p.id} className="panel p-3 flex gap-3">
                    <Link href={`/products/${p.id}`} className="w-24 h-24 rounded-md overflow-hidden bg-sunk flex-none">{p.images[0]?.url && <img src={p.images[0].url} alt="" className="w-full h-full object-cover" />}</Link>
                    <div className="flex-1 min-w-0 flex flex-col">
                        <p className="text-2xs text-ink-3">{p.vendor.name}</p>
                        <Link href={`/products/${p.id}`} className="text-sm font-medium clamp-2 hover:underline">{p.name}</Link>
                        <p className="text-sm font-semibold mt-1">{money(p.price)}</p>
                        <div className="mt-auto pt-2 flex gap-2 items-center"><div className="w-32"><QuickAdd product={p} /></div><WishButton productId={p.id} name={p.name} className="border border-line" /></div>
                    </div>
                </li>
            ))}
        </ul>
    );
}
