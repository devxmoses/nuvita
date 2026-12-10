import type { Metadata } from 'next';
import { VendorCard } from '@/components/vendor-card';
import { publicApi } from '@/lib/api';
import type { Paginated, Vendor } from '@/lib/types';

export const metadata: Metadata = { title: 'Vendors' };

export default async function VendorsPage() {
    const vendors = await publicApi<Paginated<Vendor & { _count: { products: number } }>>('/vendors?limit=100&sortBy=name&order=asc', 120);
    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-8">
            <h1 className="font-display text-4xl">Our vendors</h1>
            <p className="mt-2 text-ink-3 max-w-2xl">Independent businesses, each verified for licensing, insurance and fulfilment quality before they can list. Every one ships its own orders.</p>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {vendors.data.map((v) => <VendorCard key={v.id} vendor={v} />)}
            </div>
        </div>
    );
}
