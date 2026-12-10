import { ProductCardSkeleton } from '@/components/product-card';

export default function ShopLoading() {
    return (
        <div className="max-w-shell mx-auto px-4 md:px-6 pt-10" aria-busy="true" aria-label="Loading products">
            <div className="skel h-9 w-64" />
            <div className="skel h-4 w-96 mt-3" />
            <div className="mt-10 grid lg:grid-cols-[248px_minmax(0,1fr)] gap-8">
                <div className="hidden lg:block space-y-3">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel h-4" />)}</div>
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">{Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}</div>
            </div>
        </div>
    );
}
