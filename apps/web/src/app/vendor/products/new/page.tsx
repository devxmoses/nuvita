import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { ProductEditor } from '@/components/vendor/product-editor';
import { getMarkets } from '@/lib/data';
import { getActiveVendor } from '@/lib/vendor';

export const metadata: Metadata = { title: 'New product' };

export default async function NewProductPage() {
    const [vendor, markets] = await Promise.all([getActiveVendor(), getMarkets()]);
    return (
        <>
            <PageHead title="New product" sub={<Link href="/vendor/products" className="text-brand hover:underline">Back to products</Link>} />
            <ProductEditor vendorId={vendor!.id} markets={markets} />
        </>
    );
}
