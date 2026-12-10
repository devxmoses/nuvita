import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    // Cache Components is off on purpose: almost every page reads the session
    // cookie, and the previous caching model (dynamic by default, opt-in fetch
    // caching through `next.revalidate`) is simpler to reason about here. See
    // docs/web-tutorial.md, "Rendering and caching".
    cacheComponents: false,
    turbopack: {
        rules: {
            '*.css': {
                loaders: ['@tailwindcss/turbopack'],
                as: '*.css',
            },
        },
    },
};

export default nextConfig;
