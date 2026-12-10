import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/dash/shell';
import { Icon } from '@/components/icon';
import { ProductEditor } from '@/components/vendor/product-editor';
import { ImagesEditor, VariantsEditor } from '@/components/vendor/variants-images';
import { api, ApiError } from '@/lib/api';
import { getMarkets } from '@/lib/data';
import { getActiveVendor } from '@/lib/vendor';
import type { ProductImage, ProductPage, Variant } from '@/lib/types';

export const metadata: Metadata = { title: 'Edit product' };

export default async function EditProductPage({ params }: PageProps<'/vendor/products/[id]'>) {
    const { id } = await params;
    const [vendor, markets] = await Promise.all([getActiveVendor(), getMarkets()]);
    let product: ProductPage;
    try {
        product = await api<ProductPage>(`/products/${encodeURIComponent(id)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
    if (product.vendorId !== vendor!.id) notFound();
    // the public product read hides inactive variants; the editor wants them all
    const [variants, images] = await Promise.all([
        api<Variant[]>(`/products/${id}/variants`).catch(() => product.variants),
        api<ProductImage[]>(`/products/${id}/images`).catch(() => product.images),
    ]);

    return (
        <>
            <PageHead title={product.name} sub={<Link href="/vendor/products" className="text-brand hover:underline">Back to products</Link>}
                actions={product.isActive && vendor!.isApproved ? <a href={`/products/${product.id}`} className="btn btn-secondary btn-sm"><Icon name="external" className="w-4 h-4" />View in store</a> : undefined} />
            <div className="space-y-6">
                <ImagesEditor productId={product.id} images={images} />
                <VariantsEditor productId={product.id} variants={variants} />
                <ProductEditor vendorId={vendor!.id} markets={markets} product={{
                    id: product.id, name: product.name, brand: product.brand, description: product.description, categoryId: product.categoryId,
                    kind: product.kind, price: product.price, compareAtPrice: product.compareAtPrice, unit: product.unit, stock: product.stock,
                    isActive: product.isActive, badges: product.badges, segments: product.segments, requiresPrescription: product.requiresPrescription,
                    coldChain: product.coldChain, attributes: product.attributes, details: product.details,
                }} />
            </div>
        </>
    );
}
