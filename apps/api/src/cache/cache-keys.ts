//Cache Keys are namespaced, Redis can only delete by the exact key
export const CacheNamespace = {
    Products: 'products',
    Vendors: 'vendors',
    Categories: 'categories',
    Species: 'species',
    Markets: 'markets',
} as const;

export type CacheNamespace = (typeof CacheNamespace)[keyof typeof CacheNamespace];

export const versionKey = (namespace: CacheNamespace) => `ver:${namespace}`;

// Query objects are turned into a key by sorting their entries, so ?page=1&limit=20
// and ?limit=20&page=1 are the same cache entry rather than two.
export const stableQueryKey = (query: Record<string, unknown>): string => {
    const parts = Object.entries(query)
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([key, value]) => [key, Array.isArray(value) ? [...value].sort().join(',') : String(value)])
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`);

    return parts.length ? parts.join('&') : 'all';
};

export const listKey = (namespace: CacheNamespace, version: number, query: Record<string, unknown>) =>
    `${namespace}:v${version}:list:${stableQueryKey(query)}`;

export const itemKey = (namespace: CacheNamespace, version: number, id: string) =>
    `${namespace}:v${version}:item:${id}`;
