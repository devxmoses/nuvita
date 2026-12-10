import Link from 'next/link';
import { Icon, type IconName } from '@/components/icon';
import { ProductCard } from '@/components/product-card';
import { RecentlyViewed } from '@/components/home/recently-viewed';
import { Newsletter } from '@/components/home/newsletter';
import { Stars } from '@/components/stars';
import { publicApi } from '@/lib/api';
import { getDefaultAddress, getMarkets } from '@/lib/data';
import { compact, money } from '@/lib/format';
import type { Market, Paginated, ProductCard as Product, Vendor } from '@/lib/types';

// Gradient tones per market, from the prototype's mosaic
const TONE: Record<string, string> = {
    'food-wellness': '#3b1708', pets: '#141a3a', 'livestock-farm': '#2b2506', equipment: '#10242e',
};

export default async function HomePage() {
    const [markets, address, deals, bestsellers, newest, farm, pets, vendors] = await Promise.all([
        getMarkets(),
        getDefaultAddress(),
        publicApi<Paginated<Product>>('/products?deals=true&limit=12&sortBy=soldCount'),
        publicApi<Paginated<Product>>('/products?limit=8&sortBy=soldCount'),
        publicApi<Paginated<Product>>('/products?limit=8&sortBy=ratingAvg'),
        publicApi<Paginated<Product>>('/products?market=livestock-farm&limit=4&sortBy=soldCount'),
        publicApi<Paginated<Product>>('/products?market=pets&limit=4&sortBy=soldCount'),
        publicApi<Paginated<Vendor & { _count: { products: number } }>>('/vendors?limit=8&sortBy=name&order=asc', 120),
    ]);
    const categories = markets.flatMap((m) => m.categories);
    const [lead, ...others] = markets;

    return (
        <>
            {/* ============ HERO: MARKET MOSAIC ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 pt-6 md:pt-10">
                <h1 className="sr-only">Nuvita: food, pet, farm and health supplies from verified vendors</h1>
                <nav aria-label="Shop by market" className="grid grid-cols-2 gap-3 min-h-[380px] sm:min-h-[420px] lg:min-h-[500px]">
                    {lead && <MarketTile market={lead} size="lg" />}
                    <div className="grid grid-rows-2 gap-3">
                        {others.slice(0, 2).map((m) => <MarketTile key={m.id} market={m} />)}
                    </div>
                </nav>
            </section>

            {/* ============ CATEGORY RAIL ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-14" aria-labelledby="cat-h">
                <div className="flex items-end justify-between gap-4">
                    <h2 id="cat-h" className="text-xl font-semibold">Shop by category</h2>
                    <Link href="/shop" className="text-sm font-medium text-brand hover:underline underline-offset-4">All products</Link>
                </div>
                <ul className="hscroll mt-5 auto-cols-[132px] sm:auto-cols-[150px] lg:grid-flow-row lg:grid-cols-6 xl:grid-cols-12 lg:auto-cols-auto">
                    {categories.map((c) => (
                        <li key={c.id}>
                            <Link href={`/shop?category=${c.slug}`} className="group block">
                                <span className="block aspect-square rounded-lg overflow-hidden bg-sunk border border-line">
                                    {c.imageUrl && <img src={c.imageUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" loading="lazy" />}
                                </span>
                                <span className="mt-2 block text-[13px] font-medium leading-snug group-hover:text-brand">{c.name}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            {/* ============ DELIVERY CONTEXT ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-12" aria-labelledby="dl-h">
                <div className="panel grid md:grid-cols-[1.1fr_2fr] overflow-hidden">
                    <div className="nl-dark relative overflow-hidden px-4 py-3 md:p-7 bg-brand-700 text-white flex items-center gap-3 md:block">
                        <Curves />
                        <div className="relative flex-1 min-w-0">
                            <h2 id="dl-h" className="font-display text-[15px] min-[380px]:text-base md:text-2xl leading-tight">
                                {address ? <>Delivering to {address.city} {address.postalCode}</> : 'Delivery priced per vendor'}
                            </h2>
                            <p className="mt-0.5 md:mt-2 text-xs md:text-sm text-[#cfdcd5] leading-snug">
                                {address ? 'Each vendor quotes delivery to this address at checkout.' : 'Sign in and add an address to see who delivers to you.'}
                            </p>
                        </div>
                        <Link href={address ? '/account/addresses' : '/login'} className="relative btn btn-leaf btn-sm flex-none md:mt-5">
                            {address ? <>Change<span className="hidden md:inline">&nbsp;address</span></> : 'Sign in'}
                        </Link>
                    </div>
                    <ol className="grid grid-cols-3 divide-x divide-line">
                        {[
                            ['Mix vendors in one cart', 'Pet food from Oakland and feed from Fresno in one basket, with one payment.'],
                            ['Each vendor ships its own part', 'Every vendor prices delivery to your address, with free delivery over its threshold.'],
                            ['Track every shipment', 'Live status for each vendor’s part, and a notification at every step.'],
                        ].map(([title, body], i) => (
                            <li key={title} className="p-3 sm:p-6">
                                <span className="font-display text-xl sm:text-3xl text-brand">{i + 1}</span>
                                <h3 className="mt-1 sm:mt-2 font-semibold text-xs sm:text-sm leading-snug">{title}</h3>
                                <p className="hidden sm:block mt-1 text-sm text-ink-3 leading-relaxed">{body}</p>
                            </li>
                        ))}
                    </ol>
                </div>
            </section>

            {/* ============ DEALS ============ */}
            {deals.data.length > 0 && (
                <section className="max-w-shell mx-auto px-4 md:px-6 mt-16" aria-labelledby="deals-h">
                    <div className="flex items-end justify-between gap-4">
                        <div>
                            <p className="text-2xs font-semibold uppercase tracking-wider text-accent-700">This week only</p>
                            <h2 id="deals-h" className="text-xl font-semibold mt-1">Vendor offers</h2>
                        </div>
                        <Link href="/shop?deals=1" className="text-sm font-medium text-brand hover:underline underline-offset-4 flex-none">See all offers</Link>
                    </div>
                    <div className="hscroll mt-5 auto-cols-[46%] sm:auto-cols-[31%] lg:auto-cols-[calc((100%-80px)/6)]">
                        {deals.data.map((p) => <ProductCard key={p.id} product={p} layout="compact" />)}
                    </div>
                </section>
            )}

            {/* ============ RECOMMENDED + TRENDING ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-16 grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8" aria-label="Recommended and trending">
                <div>
                    <div className="flex items-end justify-between gap-4">
                        <h2 className="text-xl font-semibold">Top rated across the marketplace</h2>
                        <p className="text-xs text-ink-3 hidden sm:block">From verified-purchase reviews</p>
                    </div>
                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                        {newest.data.map((p) => <ProductCard key={p.id} product={p} />)}
                    </div>
                </div>
                <aside className="panel self-start" aria-labelledby="trend-h">
                    <div className="panel-head"><h2 id="trend-h" className="panel-title">Trending this week</h2><span className="text-2xs text-ink-3">by units sold</span></div>
                    <ol className="divide-line">
                        {bestsellers.data.map((p, i) => (
                            <li key={p.id}>
                                <Link href={`/products/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sunk">
                                    <span className="w-5 text-center font-display text-lg text-ink-3">{i + 1}</span>
                                    <span className="w-12 h-12 rounded-md bg-sunk overflow-hidden flex-none">{p.images[0]?.url && <img src={p.images[0].url} alt="" className="w-full h-full object-cover" loading="lazy" />}</span>
                                    <span className="flex-1 min-w-0">
                                        <span className="block text-sm font-medium truncate">{p.name}</span>
                                        <span className="block text-2xs text-ink-3">{compact(p.soldCount)} sold · {money(p.price)}</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ol>
                </aside>
            </section>

            {/* ============ MARKET COLLECTIONS ============ */}
            <Collection market={markets.find((m) => m.slug === 'livestock-farm')} products={farm.data} heading="Winter rations, delivered to the gate"
                body="Volume pricing on feed by the bag or the pallet. Freight with tail-lift from the mills." tone="#0b1f17" accent="#e7d9a8" />
            <Collection market={markets.find((m) => m.slug === 'pets')} products={pets.data} heading="Vet-formulated, not just vet-approved"
                body="Nutrition with full guaranteed analysis and feeding guides on every page." tone="#141a3a" accent="#c9d0ff" reverse />

            {/* ============ FEATURED VENDORS ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-20" aria-labelledby="vend-h">
                <div className="flex items-end justify-between gap-4">
                    <div>
                        <h2 id="vend-h" className="text-xl font-semibold">Featured vendors</h2>
                        <p className="text-sm text-ink-3 mt-1">Independent businesses, verified for licensing, insurance and fulfilment quality.</p>
                    </div>
                    <Link href="/vendor" className="text-sm font-medium text-brand hover:underline underline-offset-4 flex-none hidden sm:block">Become a vendor</Link>
                </div>
                <div className="hscroll mt-5 auto-cols-[82%] sm:auto-cols-[46%] lg:auto-cols-[calc((100%-48px)/4)]">
                    {vendors.data.map((v) => <VendorCard key={v.id} vendor={v} />)}
                </div>
            </section>

            <RecentlyViewed />

            {/* ============ TRUST ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-16" aria-label="Why shop on Nuvita">
                <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-line rounded-xl overflow-hidden border border-line">
                    {([
                        ['shield', 'Verified vendors only', 'Business licence, insurance and, for animal health, distributor licences are checked before a vendor can list.'],
                        ['refresh', '30-day returns', 'On unopened items. Perishables and cold-chain products are covered if they arrive damaged.'],
                        ['rx', 'Licensed Rx dispensing', 'Prescription veterinary products are verified with your vet before they ship.'],
                        ['lock', 'Secure payments', 'Card details go straight to Stripe and never touch Nuvita’s servers.'],
                    ] as [IconName, string, string][]).map(([icon, title, body]) => (
                        <li key={title} className="bg-surface p-6">
                            <span className="text-brand"><Icon name={icon} /></span>
                            <h3 className="mt-3 font-semibold text-sm">{title}</h3>
                            <p className="mt-1 text-sm text-ink-3 leading-relaxed">{body}</p>
                        </li>
                    ))}
                </ul>
            </section>

            {/* ============ NEWSLETTER ============ */}
            <section className="max-w-shell mx-auto px-4 md:px-6 mt-16" aria-labelledby="nl-h">
                <div className="nl-dark relative overflow-hidden rounded-xl bg-brand-700 text-white p-6 md:p-10 grid md:grid-cols-2 gap-8 items-center">
                    <Curves />
                    <div className="relative">
                        <h2 id="nl-h" className="font-display text-3xl leading-tight">Restock reminders and offers that match what you actually buy.</h2>
                        <p className="mt-3 text-sm text-[#cfdcd5]">Pick the markets you care about. One email a week, at most.</p>
                    </div>
                    <Newsletter markets={markets} />
                </div>
            </section>
        </>
    );
}

function MarketTile({ market, size }: { market: Market; size?: 'lg' }) {
    const tone = TONE[market.slug] ?? '#14201b';
    const productCount = market.categories.length;
    return (
        <Link href={`/shop?market=${market.slug}`} className="group relative rounded-xl overflow-hidden bg-sunk block">
            {market.imageUrl && <img src={market.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition duration-700" fetchPriority={size === 'lg' ? 'high' : 'auto'} />}
            <span className="absolute inset-0" style={{ background: `linear-gradient(to top, ${tone}f2 0%, ${tone}b3 38%, ${tone}33 62%, transparent 80%)` }} />
            <span className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                <span className="block text-2xs font-semibold uppercase tracking-wider text-white/75">{productCount} {productCount === 1 ? 'category' : 'categories'}</span>
                <span className={`block font-display ${size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-2xl'} leading-tight mt-1`}>{market.name}</span>
                <span className={`mt-1 ${size === 'lg' ? 'block' : 'hidden sm:block'} text-sm text-white/80 max-w-xs`}>{market.blurb}</span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold">Shop now <Icon name="arrowRight" className="w-4 h-4 group-hover:translate-x-1 transition" /></span>
            </span>
        </Link>
    );
}

function Collection({ market, products, heading, body, tone, accent, reverse }: {
    market?: Market; products: Product[]; heading: string; body: string; tone: string; accent: string; reverse?: boolean;
}) {
    if (!market || products.length === 0) return null;
    return (
        <section className="max-w-shell mx-auto px-4 md:px-6 mt-12" aria-label={market.name}>
            <div className={`grid gap-4 ${reverse ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : 'lg:grid-cols-[380px_minmax(0,1fr)]'}`}>
                <div className={`relative rounded-xl overflow-hidden min-h-[280px] bg-sunk ${reverse ? 'lg:order-2' : ''}`}>
                    {market.imageUrl && <img src={market.imageUrl} alt="" className="absolute inset-0 w-full h-full object-cover" loading="lazy" />}
                    <div className="absolute inset-0" style={{ background: `linear-gradient(to top, ${tone}d9, ${tone}4d 55%, transparent)` }} />
                    <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                        <p className="text-2xs font-semibold uppercase tracking-wider" style={{ color: accent }}>{market.name}</p>
                        <h2 className="font-display text-3xl mt-1 leading-tight">{heading}</h2>
                        <p className="mt-2 text-sm text-white/80">{body}</p>
                        <Link href={`/shop?market=${market.slug}`} className="btn btn-glass btn-sm mt-4 gap-1.5">Shop {market.name.toLowerCase()}<Icon name="arrowRight" className="w-4 h-4" /></Link>
                    </div>
                </div>
                <div className={`grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 ${reverse ? 'lg:order-1' : ''}`}>
                    {products.map((p) => <ProductCard key={p.id} product={p} />)}
                </div>
            </div>
        </section>
    );
}

export function VendorCard({ vendor }: { vendor: Vendor & { _count?: { products?: number } } }) {
    return (
        <Link href={`/vendors/${vendor.slug}`} className="group panel overflow-hidden block hover:border-line-2 transition">
            <div className="relative h-28 bg-sunk overflow-hidden">
                {vendor.coverImageUrl && <img src={vendor.coverImageUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-700" loading="lazy" />}
                <span className="absolute -bottom-5 left-4 w-12 h-12 rounded-lg grid place-items-center text-white font-display text-xl border-2 border-surface" style={{ background: vendor.brandColor ?? '#1f4d3a' }}>
                    {vendor.name.charAt(0)}
                </span>
            </div>
            <div className="p-4 pt-7">
                <p className="font-semibold flex items-center gap-1.5">{vendor.name}{vendor.isApproved && <Icon name="shield" className="w-4 h-4 text-brand" title="Verified vendor" />}</p>
                <p className="text-xs text-ink-3 mt-0.5">{vendor.city}{vendor._count?.products !== undefined && ` · ${vendor._count.products} products`}</p>
                <p className="text-sm text-ink-2 mt-2 clamp-2">{vendor.tagline}</p>
            </div>
        </Link>
    );
}

function Curves() {
    return (
        <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 400 200" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
            <path d="M290 200C310 160 350 146 400 154V200Z" fill="#fff" fillOpacity=".05" />
            <g fill="none" stroke="#fff" strokeLinecap="round">
                <path d="M120 214C220 150 290 220 410 120" strokeWidth="1.2" opacity=".12" />
                <path d="M150 222C240 166 305 228 410 140" strokeWidth="1.2" opacity=".08" />
                <path d="M180 230C260 182 320 236 410 160" strokeWidth="1.2" opacity=".05" />
            </g>
        </svg>
    );
}

export { Stars };
