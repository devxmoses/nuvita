import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { Stars } from '@/components/stars';
import { ProductCard } from '@/components/product-card';
import { ApiError, publicApi } from '@/lib/api';
import { formatDate, money } from '@/lib/format';
import type { Paginated, ProductCard as Card, Storefront } from '@/lib/types';

async function loadVendor(slug: string) {
    try {
        return await publicApi<Storefront>(`/vendors/by-slug/${encodeURIComponent(slug)}`, 60);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
}

export async function generateMetadata({ params }: PageProps<'/vendors/[slug]'>): Promise<Metadata> {
    const vendor = await loadVendor((await params).slug);
    return { title: vendor.name, description: vendor.tagline ?? undefined };
}

export default async function StorefrontPage({ params }: PageProps<'/vendors/[slug]'>) {
    const vendor = await loadVendor((await params).slug);
    const products = await publicApi<Paginated<Card>>(`/products?vendorId=${vendor.id}&limit=60&sortBy=soldCount`, 30);
    const cities = vendor.deliveryZones.map((z) => z.city).filter(Boolean);
    const fees = vendor.deliveryZones.map((z) => z.fee);
    const freeAbove = vendor.deliveryZones.find((z) => z.freeAbove !== null)?.freeAbove;

    return (
        <div>
            <div className="relative h-56 md:h-72 bg-sunk overflow-hidden">
                {vendor.coverImageUrl && <img src={vendor.coverImageUrl} alt="" className="w-full h-full object-cover" />}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f17]/80 to-transparent" />
            </div>
            <div className="max-w-shell mx-auto px-4 md:px-6 -mt-16 relative">
                <div className="flex flex-col md:flex-row md:items-end gap-5">
                    <span className="w-24 h-24 rounded-xl grid place-items-center text-white font-display text-4xl border-4 border-paper shadow-pop flex-none" style={{ background: vendor.brandColor ?? '#1f4d3a' }}>{vendor.name.charAt(0)}</span>
                    <div className="flex-1 min-w-0 md:pb-2">
                        <h1 className="font-display text-3xl md:text-4xl flex items-center gap-2 md:text-white md:drop-shadow">{vendor.name}<Icon name="shield" className="w-6 h-6 text-brand md:text-[#8fd1a9]" title="Verified vendor" /></h1>
                        <p className="text-ink-3 md:text-white/85 mt-1">{vendor.tagline}</p>
                    </div>
                </div>
                <dl className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-px bg-line rounded-xl overflow-hidden border border-line">
                    {[
                        ['Rating', vendor.stats.ratingCount ? <span className="inline-flex items-center gap-2">{vendor.stats.ratingAvg.toFixed(1)}<Stars rating={vendor.stats.ratingAvg} /></span> : 'New'],
                        ['Products', vendor.stats.productCount],
                        ['Units sold', vendor.stats.unitsSold],
                        ['On Nuvita since', formatDate(vendor.createdAt, { month: 'short', year: 'numeric' })],
                    ].map(([label, value]) => (
                        <div key={String(label)} className="bg-surface p-4">
                            <dt className="text-xs text-ink-3">{label}</dt>
                            <dd className="mt-1 text-lg font-semibold">{value}</dd>
                        </div>
                    ))}
                </dl>

                <div className="mt-10 grid lg:grid-cols-[280px_minmax(0,1fr)] gap-8">
                    <aside className="space-y-4">
                        <div className="panel p-5">
                            <h2 className="text-sm font-semibold">About</h2>
                            <p className="mt-2 text-sm text-ink-2 leading-relaxed">{vendor.description}</p>
                            {vendor.city && <p className="mt-3 text-sm text-ink-3 flex items-center gap-1.5"><Icon name="pin" className="w-4 h-4" />{vendor.city}</p>}
                        </div>
                        <div className="panel p-5">
                            <h2 className="text-sm font-semibold flex items-center gap-1.5"><Icon name="truck" className="w-4 h-4 text-brand" />Delivery</h2>
                            {cities.length ? (
                                <>
                                    <p className="mt-2 text-sm text-ink-2">Delivers to {cities.length} {cities.length === 1 ? 'city' : 'cities'}{fees.length ? ` from ${money(Math.min(...fees))}` : ''}{freeAbove ? `, free over ${money(freeAbove)}` : ''}.</p>
                                    <ul className="mt-3 flex flex-wrap gap-1.5">{cities.map((c) => <li key={c} className="badge badge-neutral">{c}</li>)}</ul>
                                </>
                            ) : <p className="mt-2 text-sm text-ink-3">Delivery areas not published yet.</p>}
                        </div>
                    </aside>
                    <section aria-labelledby="vp-h">
                        <div className="flex items-end justify-between">
                            <h2 id="vp-h" className="text-xl font-semibold">Products <span className="text-ink-3 font-normal">({products.meta.total})</span></h2>
                            <Link href={`/shop?q=${encodeURIComponent(vendor.name.split(' ')[0])}`} className="text-sm text-brand hover:underline">Search this vendor</Link>
                        </div>
                        <div className="mt-5 grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                            {products.data.map((p) => <ProductCard key={p.id} product={p} />)}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
