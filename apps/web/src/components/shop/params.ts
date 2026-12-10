// The shop page keeps every filter in the URL, so a filtered listing can be
// bookmarked, shared and navigated with the back button. These helpers convert
// between the URL and what the API expects.

export type ShopSearch = Record<string, string | string[] | undefined>;

export const SORTS = [
    { value: 'popular', label: 'Most popular', sortBy: 'soldCount', order: 'desc' },
    { value: 'rating', label: 'Highest rated', sortBy: 'ratingAvg', order: 'desc' },
    { value: 'price-asc', label: 'Price: low to high', sortBy: 'price', order: 'asc' },
    { value: 'price-desc', label: 'Price: high to low', sortBy: 'price', order: 'desc' },
    { value: 'new', label: 'Newest', sortBy: 'createdAt', order: 'desc' },
] as const;

export const PAGE_SIZE = 24;

export const list = (value: string | string[] | undefined) => (value === undefined ? [] : ([] as string[]).concat(value));
export const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

const dollarsToCents = (value?: string) => {
    const n = Number(value);
    return value && Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
};

export function apiParams(search: ShopSearch, withPaging = true) {
    const sort = SORTS.find((s) => s.value === one(search.sort)) ?? SORTS[0];
    const page = Math.max(1, Number(one(search.page)) || 1);
    return {
        market: one(search.market),
        category: one(search.category),
        q: one(search.q),
        attrs: list(search.attrs),
        brands: list(search.brands),
        minPrice: dollarsToCents(one(search.min)),
        maxPrice: dollarsToCents(one(search.max)),
        minRating: one(search.rating),
        inStock: one(search.instock) === '1' ? 'true' : undefined,
        deals: one(search.deals) === '1' ? 'true' : undefined,
        ...(withPaging ? { sortBy: sort.sortBy, order: sort.order, page: String(page), limit: String(PAGE_SIZE) } : {}),
    };
}

// Builds a /shop URL from the current search with some keys changed. Any change
// to the filters resets to page 1, or a narrower filter can land past the end.
export function shopHref(search: ShopSearch, changes: Record<string, string | string[] | null>) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(search)) {
        if (key in changes || value === undefined) continue;
        for (const v of list(value)) next.append(key, v);
    }
    for (const [key, value] of Object.entries(changes)) {
        if (value === null) continue;
        for (const v of list(value)) if (v !== '') next.append(key, v);
    }
    if (!('page' in changes)) next.delete('page');
    const text = next.toString();
    return text ? `/shop?${text}` : '/shop';
}
