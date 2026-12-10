import Link from 'next/link';
import { Icon } from './icon';
import { Stars } from './stars';
import { QuickAdd, WishButton } from './product-actions';
import { compact, discountPct, money } from '@/lib/format';
import type { ProductCard as Product } from '@/lib/types';

// The prototype's product card in its three layouts. A server component: only
// the wishlist heart and the add button are client islands.
export function ProductCard({ product, layout = 'grid', rank }: { product: Product; layout?: 'grid' | 'list' | 'compact'; rank?: number }) {
    const off = discountPct(product.price, product.compareAtPrice);
    const from = product.variants.length > 1 && new Set(product.variants.map((v) => v.price)).size > 1;
    const price = from ? Math.min(...product.variants.map((v) => v.price)) : product.price;
    const image = product.images[0]?.url;
    const href = `/products/${product.id}`;
    const inStock = product.variants.length ? product.variants.some((v) => v.stock > 0) : product.stock > 0;

    const badges = (
        <>
            {off > 0 && <span className="badge badge-deal">−{off}%</span>}
            {product.badges.slice(0, 1).map((b) => <span key={b} className="badge bg-white/95 text-ink">{b}</span>)}
            {product.requiresPrescription && <span className="badge badge-info"><Icon name="rx" className="w-3 h-3" />Rx</span>}
            {product.coldChain && <span className="badge badge-info"><Icon name="snow" className="w-3 h-3" />Cold</span>}
        </>
    );
    const priceLine = (
        <>
            {from && <span className="text-2xs text-ink-3 mr-1">from</span>}
            <span className="price-now price">{money(price)}</span>
            {product.compareAtPrice && !from && <span className="price-was price text-xs ml-1">{money(product.compareAtPrice)}</span>}
        </>
    );
    const rating = product.ratingCount > 0
        ? <><Stars rating={product.ratingAvg} /><span>{product.ratingAvg.toFixed(1)} · {compact(product.ratingCount)}</span></>
        : <span>New</span>;

    if (layout === 'list') {
        return (
            <article className="pcard sm:flex-row">
                <div className="pcard-media sm:w-56 flex-none !aspect-[4/3]">
                    {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <div className="img-mat w-full h-full" />}
                    <div className="absolute left-2 top-2 flex gap-1">{badges}</div>
                </div>
                <div className="flex-1 p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
                    <div className="flex-1 min-w-0">
                        {product.category && <p className="text-2xs font-semibold uppercase tracking-wider text-ink-3">{product.category.name}</p>}
                        <h3 className="mt-1 font-semibold leading-snug"><Link className="pcard-link hover:underline underline-offset-2" href={href}>{product.name}</Link></h3>
                        <p className="mt-1 text-sm text-ink-3">by <span className="text-ink-2">{product.vendor.name}</span>{product.vendor.city && ` · ${product.vendor.city}`}</p>
                        {product.description && <p className="mt-2 text-sm text-ink-2 clamp-2 max-w-prose">{product.description}</p>}
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
                            <span className="inline-flex items-center gap-1.5">{rating}</span>
                            <span className={inStock ? 'text-success' : 'text-danger font-medium'}>{inStock ? 'In stock' : 'Out of stock'}</span>
                            {product.unit && <span>per {product.unit}</span>}
                        </div>
                    </div>
                    <div className="sm:w-40 flex sm:flex-col items-center sm:items-end justify-between gap-3">
                        <div className="text-lg">{priceLine}</div>
                        <div className="flex gap-2 sm:w-full">
                            <WishButton productId={product.id} name={product.name} className="border border-line flex-none" />
                            <div className="flex-1 min-w-[96px]"><QuickAdd product={product} /></div>
                        </div>
                    </div>
                </div>
            </article>
        );
    }

    return (
        <article className="pcard group">
            <div className="pcard-media">
                {image ? <img src={image} alt="" loading="lazy" decoding="async" /> : <div className="img-mat w-full h-full" />}
                <div className="absolute left-2 top-2 flex flex-wrap gap-1">{badges}</div>
                {rank && <span className="absolute left-2 bottom-2 font-display text-2xl text-white drop-shadow">{rank}</span>}
                <WishButton productId={product.id} name={product.name} className="absolute right-2 top-2" />
                {layout !== 'compact' && <div className="pcard-quick absolute inset-x-2 bottom-2 hidden sm:block"><QuickAdd product={product} /></div>}
            </div>
            <div className="flex-1 flex flex-col p-3 sm:p-3.5">
                <p className="text-2xs text-ink-3 truncate">{product.vendor.name}</p>
                <h3 className="mt-0.5 text-sm font-medium leading-snug clamp-2 min-h-[2.5em]"><Link className="pcard-link" href={href}>{product.name}</Link></h3>
                <div className="mt-1.5 flex items-center gap-1.5 text-2xs text-ink-3">{rating}</div>
                <div className="mt-auto pt-2 text-[15px] leading-tight">{priceLine}</div>
                <p className="mt-1 text-2xs text-ink-3 truncate">
                    {inStock ? <><Icon name="truck" className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />Ships from {product.vendor.city ?? 'the vendor'}</> : <span className="text-danger font-medium">Out of stock</span>}
                </p>
                {layout !== 'compact' && <div className="mt-2.5 sm:hidden"><QuickAdd product={product} /></div>}
            </div>
        </article>
    );
}

export function ProductCardSkeleton() {
    return (
        <div className="panel overflow-hidden" aria-hidden="true">
            <div className="skel !rounded-none aspect-[4/3.4]" />
            <div className="p-3.5 space-y-2"><div className="skel h-2.5 w-1/3" /><div className="skel h-3.5 w-11/12" /><div className="skel h-3.5 w-2/3" /><div className="skel h-4 w-1/4 mt-3" /></div>
        </div>
    );
}
