import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { Stars } from '@/components/stars';
import { ProductCard } from '@/components/product-card';
import { Gallery } from '@/components/product/gallery';
import { BuyBox } from '@/components/product/buy-box';
import { ProductSections } from '@/components/product/sections';
import { RecentlyViewed } from '@/components/home/recently-viewed';
import { ApiError, publicApi } from '@/lib/api';
import { formatDate } from '@/lib/format';
import type { ProductCard as Card, ProductPage, Review } from '@/lib/types';

async function loadProduct(id: string) {
    try {
        return await publicApi<ProductPage>(`/products/${encodeURIComponent(id)}`, 30);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
}

export async function generateMetadata({ params }: PageProps<'/products/[id]'>): Promise<Metadata> {
    const product = await loadProduct((await params).id);
    return {
        title: `${product.name} by ${product.vendor.name}`,
        description: product.description?.slice(0, 155),
        openGraph: { images: product.images[0]?.url ? [product.images[0].url] : [] },
    };
}

export default async function ProductPageRoute({ params }: PageProps<'/products/[id]'>) {
    const { id } = await params;
    const product = await loadProduct(id);
    // an unapproved vendor's product only shows to the API's owner/admin paths
    if (!product.vendor.isApproved || !product.isActive) notFound();

    const [reviews, related] = await Promise.all([
        publicApi<Review[]>(`/reviews?productId=${id}`, 30),
        publicApi<Card[]>(`/products/${id}/related`, 60),
    ]);
    const market = product.category?.market ?? product.category?.parent?.market;
    const root = product.category?.parent ?? product.category;
    const breakdown = [5, 4, 3, 2, 1].map((stars) => ({ stars, count: reviews.filter((r) => r.rating === stars).length }));

    // Product structured data for search engines
    const jsonLd = {
        '@context': 'https://schema.org', '@type': 'Product', name: product.name, brand: product.brand,
        image: product.images.map((i) => i.url).filter(Boolean), description: product.description,
        offers: { '@type': 'Offer', priceCurrency: 'USD', price: (product.price / 100).toFixed(2), availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
        ...(product.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.ratingAvg, reviewCount: product.ratingCount } } : {}),
    };

    return (
        <div className="max-w-shell mx-auto px-4 md:px-6">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
            <nav aria-label="Breadcrumb" className="pt-5 text-xs text-ink-3">
                <ol className="flex flex-wrap items-center gap-1.5">
                    <li><Link href="/" className="hover:text-ink hover:underline">Home</Link></li>
                    {market && <><li><Icon name="chevronRight" className="w-3 h-3" /></li><li><Link href={`/shop?market=${market.slug}`} className="hover:text-ink hover:underline">{market.name}</Link></li></>}
                    {root && <><li><Icon name="chevronRight" className="w-3 h-3" /></li><li><Link href={`/shop?category=${root.slug}`} className="hover:text-ink hover:underline">{root.name}</Link></li></>}
                    {product.category?.parent && <><li><Icon name="chevronRight" className="w-3 h-3" /></li><li><Link href={`/shop?category=${product.category.slug}`} className="hover:text-ink hover:underline">{product.category.name}</Link></li></>}
                </ol>
            </nav>

            <div className="mt-4 grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
                <Gallery images={product.images} name={product.name} />
                <section aria-labelledby="pdp-title">
                    {product.brand && <p className="text-sm font-medium text-brand">{product.brand}</p>}
                    <h1 id="pdp-title" className="font-display text-3xl md:text-[34px] leading-tight mt-1">{product.name}</h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-3">
                        {product.ratingCount > 0 ? (
                            <a href="#reviews" className="inline-flex items-center gap-1.5 hover:text-ink"><Stars rating={product.ratingAvg} />{product.ratingAvg.toFixed(1)} · {product.ratingCount} reviews</a>
                        ) : <span>No reviews yet</span>}
                        {product.soldCount > 0 && <span>{product.soldCount} sold</span>}
                    </div>

                    <Link href={`/vendors/${product.vendor.slug}`} className="mt-5 flex items-center gap-3 p-3 rounded-lg border border-line hover:border-line-2 bg-surface">
                        <span className="w-10 h-10 rounded-md grid place-items-center text-white font-display text-lg flex-none" style={{ background: product.vendor.brandColor ?? '#1f4d3a' }}>{product.vendor.name.charAt(0)}</span>
                        <span className="flex-1 min-w-0">
                            <span className="block text-sm font-semibold flex items-center gap-1.5">Sold and shipped by {product.vendor.name}<Icon name="shield" className="w-4 h-4 text-brand" title="Verified vendor" /></span>
                            <span className="block text-xs text-ink-3 truncate">{product.vendor.city} · {product.vendor.tagline}</span>
                        </span>
                        <Icon name="chevronRight" className="w-4 h-4 text-ink-3" />
                    </Link>

                    <div className="mt-6"><BuyBox product={product} details={product.details} /></div>

                    {product.species.length > 0 && (
                        <p className="mt-6 text-sm text-ink-3">Suitable for: {product.species.map((s) => s.name).join(', ')}</p>
                    )}
                </section>
            </div>

            <div className="mt-14 grid lg:grid-cols-[minmax(0,1fr)_340px] gap-10">
                <ProductSections kind={product.kind} description={product.description} badges={product.badges} details={product.details}
                    rx={product.requiresPrescription} categorySlug={product.category?.slug} />
                <aside className="hidden lg:block">
                    <div className="panel p-5 sticky top-[160px]">
                        <h2 className="text-sm font-semibold">About {product.vendor.name}</h2>
                        <p className="mt-2 text-sm text-ink-2 leading-relaxed">{product.vendor.tagline}</p>
                        <p className="mt-3 text-xs text-ink-3">Selling on Nuvita since {formatDate(product.vendor.createdAt, { month: 'long', year: 'numeric' })}</p>
                        <Link href={`/vendors/${product.vendor.slug}`} className="btn btn-secondary btn-sm mt-4 w-full">Visit storefront</Link>
                    </div>
                </aside>
            </div>

            <section id="reviews" className="mt-6 pt-8 border-t border-line scroll-mt-[160px]" aria-labelledby="reviews-h">
                <h2 id="reviews-h" className="text-xl font-semibold">Customer reviews</h2>
                {reviews.length === 0 ? (
                    <p className="mt-3 text-sm text-ink-3">No reviews yet. Reviews come only from buyers whose order was delivered.</p>
                ) : (
                    <div className="mt-6 grid md:grid-cols-[260px_minmax(0,1fr)] gap-10">
                        <div>
                            <p className="font-display text-5xl">{product.ratingAvg.toFixed(1)}</p>
                            <Stars rating={product.ratingAvg} className="mt-2" />
                            <p className="text-sm text-ink-3 mt-1">{product.ratingCount} verified reviews</p>
                            <ul className="mt-5 space-y-1.5">
                                {breakdown.map((b) => (
                                    <li key={b.stars} className="flex items-center gap-2 text-xs">
                                        <span className="w-10 text-ink-2">{b.stars} star</span>
                                        <span className="flex-1 h-2 rounded-full bg-sunk overflow-hidden"><span className="block h-full bg-[#b7791f]" style={{ width: `${(b.count / reviews.length) * 100}%` }} /></span>
                                        <span className="w-6 text-right text-ink-3 tabular">{b.count}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <ul className="divide-line">
                            {reviews.slice(0, 12).map((r) => (
                                <li key={r.id} className="py-5 first:pt-0">
                                    <div className="flex items-center gap-2"><Stars rating={r.rating} /><span className="badge badge-success"><Icon name="check" className="w-3 h-3" />Verified purchase</span></div>
                                    {r.comment && <p className="mt-2 text-[15px] text-ink-2 leading-relaxed max-w-prose">{r.comment}</p>}
                                    <p className="mt-2 text-xs text-ink-3">{r.authorName} · {formatDate(r.createdAt)}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>

            {related.length > 0 && (
                <section className="mt-16" aria-labelledby="related-h">
                    <h2 id="related-h" className="text-xl font-semibold">You might also need</h2>
                    <div className="hscroll mt-5 auto-cols-[46%] sm:auto-cols-[31%] lg:auto-cols-[calc((100%-80px)/6)]">
                        {related.map((p) => <ProductCard key={p.id} product={p} layout="compact" />)}
                    </div>
                </section>
            )}
            <RecentlyViewed exclude={product.id} />
        </div>
    );
}
