import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { ProductCard } from '@/components/product-card';
import { Filters, MobileFilters, SortSelect } from '@/components/shop/filters';
import { apiParams, list, one, PAGE_SIZE, shopHref, SORTS, type ShopSearch } from '@/components/shop/params';
import { ApiError, publicApi, toQuery } from '@/lib/api';
import { getMarkets } from '@/lib/data';
import type { CategoryPage, Facets, Market, Paginated, ProductCard as Product } from '@/lib/types';

async function loadScope(search: ShopSearch, markets: Market[]) {
    const categorySlug = one(search.category);
    const marketSlug = one(search.market);
    let category: CategoryPage | null = null;
    if (categorySlug) {
        category = await publicApi<CategoryPage>(`/categories/by-slug/${encodeURIComponent(categorySlug)}`, 300).catch((e) => {
            if (e instanceof ApiError && e.status === 404) return null;
            throw e;
        });
    }
    const market = markets.find((m) => m.slug === (category?.market?.slug ?? marketSlug));
    return { category, market };
}

export async function generateMetadata({ searchParams }: PageProps<'/shop'>): Promise<Metadata> {
    const search = (await searchParams) as ShopSearch;
    const markets = await getMarkets();
    const { category, market } = await loadScope(search, markets);
    const q = one(search.q);
    return { title: q ? `“${q}”` : category?.name ?? market?.name ?? (one(search.deals) ? 'Deals' : 'All products') };
}

export default async function ShopPage({ searchParams }: PageProps<'/shop'>) {
    const search = (await searchParams) as ShopSearch;
    const markets = await getMarkets();
    const { category, market } = await loadScope(search, markets);
    const params = apiParams(search);
    // facet counts are over the scope only, ignoring the facets themselves
    const scopeParams = { market: params.market, category: params.category, q: params.q, deals: params.deals };

    const [results, facets] = await Promise.all([
        publicApi<Paginated<Product>>(`/products${toQuery(params)}`, 30),
        publicApi<Facets>(`/products/facets${toQuery(scopeParams)}`, 60),
    ]);

    const q = one(search.q);
    const deals = one(search.deals) === '1';
    const view = one(search.view) === 'list' ? 'list' : 'grid';
    const title = q ? `Results for “${q}”` : category?.name ?? market?.name ?? (deals ? 'Vendor offers' : 'All products');
    const blurb = category?.description ?? market?.blurb ?? (deals ? 'Limited-time prices from independent vendors.' : 'Everything on Nuvita, from every verified vendor.');

    // the sidebar tree: a market lists its categories; a category lists its
    // subcategories (or, for a subcategory, its siblings)
    const activeSlug = category?.slug;
    const tree = category
        ? category.parent
            ? [{ id: category.parent.id, name: `All ${category.parent.name.toLowerCase()}`, slug: category.parent.slug, active: false, children: category.siblings.map((s) => ({ ...s, active: s.slug === activeSlug })) }]
            : [{ id: category.id, name: category.name, slug: category.slug, active: true, children: category.children.map((s) => ({ ...s, active: false })) }]
        : market
            ? market.categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, active: false }))
            : markets.flatMap((m) => m.categories).map((c) => ({ id: c.id, name: c.name, slug: c.slug, active: false }));

    const attrs = list(search.attrs);
    const brands = list(search.brands);
    const active = [
        ...attrs.map((pair) => ({ label: pair.split(':').slice(1).join(':'), href: shopHref(search, { attrs: attrs.filter((a) => a !== pair) }) })),
        ...brands.map((b) => ({ label: b, href: shopHref(search, { brands: brands.filter((x) => x !== b) }) })),
        ...(one(search.min) || one(search.max) ? [{ label: `$${one(search.min) ?? '0'} – $${one(search.max) ?? '∞'}`, href: shopHref(search, { min: null, max: null }) }] : []),
        ...(one(search.rating) ? [{ label: `${one(search.rating)}+ stars`, href: shopHref(search, { rating: null }) }] : []),
        ...(one(search.instock) ? [{ label: 'In stock', href: shopHref(search, { instock: null }) }] : []),
        ...(deals && (category || market || q) ? [{ label: 'On offer', href: shopHref(search, { deals: null }) }] : []),
    ];
    const filterProps = { search, facets, filters: category?.filters ?? [], scope: { market, tree } };
    const { page, pageCount, total } = results.meta;

    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pb-8">
            <nav aria-label="Breadcrumb" className="pt-5 text-xs text-ink-3">
                <ol className="flex flex-wrap items-center gap-1.5">
                    <li><Link href="/" className="hover:text-ink">Home</Link></li>
                    {market && <><li aria-hidden="true">/</li><li><Link href={`/shop?market=${market.slug}`} className="hover:text-ink">{market.name}</Link></li></>}
                    {category?.parent && <><li aria-hidden="true">/</li><li><Link href={`/shop?category=${category.parent.slug}`} className="hover:text-ink">{category.parent.name}</Link></li></>}
                    {category && <><li aria-hidden="true">/</li><li aria-current="page" className="text-ink-2">{category.name}</li></>}
                    {!market && !category && <><li aria-hidden="true">/</li><li aria-current="page" className="text-ink-2">{q ? 'Search' : deals ? 'Deals' : 'Shop'}</li></>}
                </ol>
            </nav>

            <header className="mt-4 flex flex-col md:flex-row md:items-end gap-4 md:gap-8">
                <div className="flex-1 min-w-0">
                    <h1 className="font-display text-3xl md:text-4xl leading-tight">{title}</h1>
                    <p className="mt-2 text-ink-3 max-w-2xl">{blurb}</p>
                </div>
                {category?.imageUrl && !category.parent && (
                    <img src={category.imageUrl} alt="" className="hidden md:block w-44 h-24 rounded-lg object-cover border border-line" />
                )}
            </header>

            {/* sideways navigation: subcategories, or a market's categories */}
            {(category?.children.length || category?.siblings.length || (market && !category)) ? (
                <ul className="hscroll mt-5 auto-cols-max !gap-2">
                    {(category ? (category.children.length ? category.children : category.siblings) : market!.categories).map((c) => (
                        <li key={c.id}>
                            <Link href={shopHref(search, { category: c.slug, market: null, attrs: null })} className={`chip ${c.slug === activeSlug ? 'is-active' : ''}`}>{c.name}</Link>
                        </li>
                    ))}
                </ul>
            ) : null}

            <div className="mt-6 grid lg:grid-cols-[248px_minmax(0,1fr)] gap-8">
                <aside className="hidden lg:block" aria-label="Filters"><Filters {...filterProps} /></aside>
                <section aria-labelledby="results-h" className="min-w-0">
                    <h2 id="results-h" className="sr-only">Results</h2>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 pb-3 border-b border-line">
                        <MobileFilters {...filterProps} activeCount={active.length} />
                        <p className="text-sm text-ink-2" aria-live="polite">
                            <b className="tabular">{total}</b> {total === 1 ? 'product' : 'products'}
                            {total > PAGE_SIZE && <span className="text-ink-3"> · page {page} of {pageCount}</span>}
                        </p>
                        <div className="ml-auto flex items-center gap-2">
                            <SortSelect search={search} sorts={SORTS} />
                            <div className="hidden sm:inline-flex rounded-md border border-line-2 bg-surface p-0.5" role="group" aria-label="Layout">
                                <Link href={shopHref(search, { view: null, page: one(search.page) ?? null })} scroll={false} className={`btn btn-sm btn-icon !h-7 !w-8 ${view === 'grid' ? 'bg-sunk' : 'btn-ghost'}`} aria-label="Grid view" aria-current={view === 'grid'}><Icon name="grid" className="w-4 h-4" /></Link>
                                <Link href={shopHref(search, { view: 'list', page: one(search.page) ?? null })} scroll={false} className={`btn btn-sm btn-icon !h-7 !w-8 ${view === 'list' ? 'bg-sunk' : 'btn-ghost'}`} aria-label="List view" aria-current={view === 'list'}><Icon name="list" className="w-4 h-4" /></Link>
                            </div>
                        </div>
                    </div>

                    {active.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-3">
                            {active.map((f) => (
                                <Link key={f.label + f.href} href={f.href} scroll={false} className="chip">{f.label}<Icon name="x" className="w-3.5 h-3.5" /><span className="sr-only">Remove filter</span></Link>
                            ))}
                            <Link href={shopHref(search, { attrs: null, brands: null, min: null, max: null, rating: null, instock: null })} scroll={false} className="text-sm text-ink-3 underline underline-offset-4 self-center ml-1">Clear all</Link>
                        </div>
                    )}

                    {results.data.length === 0 ? (
                        <div className="mt-10 panel p-10 text-center">
                            <span className="mx-auto w-14 h-14 rounded-full bg-sunk grid place-items-center text-ink-3"><Icon name="search" className="w-6 h-6" /></span>
                            <p className="mt-4 font-semibold">No products match these filters</p>
                            <p className="mt-1 text-sm text-ink-3">Try removing a filter, or search the whole marketplace.</p>
                            <div className="mt-5 flex justify-center gap-2">
                                {active.length > 0 && <Link href={shopHref(search, { attrs: null, brands: null, min: null, max: null, rating: null, instock: null })} className="btn btn-primary">Clear filters</Link>}
                                <Link href="/shop" className="btn btn-secondary">Browse everything</Link>
                            </div>
                        </div>
                    ) : view === 'list' ? (
                        <div className="mt-5 grid gap-3">{results.data.map((p) => <ProductCard key={p.id} product={p} layout="list" />)}</div>
                    ) : (
                        <div className="mt-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">{results.data.map((p) => <ProductCard key={p.id} product={p} />)}</div>
                    )}

                    {pageCount > 1 && (
                        <nav className="mt-10 flex items-center justify-center gap-1" aria-label="Pagination">
                            <PageLink search={search} page={page - 1} disabled={page <= 1} label="Previous"><Icon name="chevronLeft" className="w-4 h-4" /></PageLink>
                            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                                <PageLink key={n} search={search} page={n} current={n === page}>{n}</PageLink>
                            ))}
                            <PageLink search={search} page={page + 1} disabled={page >= pageCount} label="Next"><Icon name="chevronRight" className="w-4 h-4" /></PageLink>
                        </nav>
                    )}
                </section>
            </div>
        </div>
    );
}

function PageLink({ search, page, children, disabled, current, label }: { search: ShopSearch; page: number; children: React.ReactNode; disabled?: boolean; current?: boolean; label?: string }) {
    if (disabled) return <span className="btn btn-ghost btn-sm btn-icon opacity-40" aria-hidden="true">{children}</span>;
    return (
        <Link href={shopHref(search, { page: page > 1 ? String(page) : null })} aria-label={label} aria-current={current ? 'page' : undefined}
            className={`btn btn-sm btn-icon ${current ? 'btn-primary' : 'btn-ghost'}`}>{children}</Link>
    );
}
