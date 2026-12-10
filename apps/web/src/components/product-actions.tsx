'use client';

import Link from 'next/link';
import { Icon } from './icon';
import { useAddToCart, useMounted, useWishlist } from '@/lib/hooks';
import { useToast } from './providers';
import type { ProductCard } from '@/lib/types';

export function WishButton({ productId, name, className = '' }: { productId: string; name: string; className?: string }) {
    const wishlist = useWishlist();
    const mounted = useMounted();
    const toast = useToast();
    const pressed = mounted && wishlist.has(productId);
    return (
        <button type="button" className={`wish-btn z-above ${className}`} aria-pressed={pressed} aria-label={`Save ${name} to your list`}
            onClick={(e) => {
                e.preventDefault();
                const added = wishlist.toggle(productId);
                toast(added ? 'Saved to your list' : 'Removed from your list', added ? { action: { label: 'View', href: '/account/wishlist' } } : {});
            }}>
            <Icon name="heart" className="w-4 h-4" />
        </button>
    );
}

// Products sold by variant open their page to choose one; others add directly.
export function QuickAdd({ product, className = '' }: { product: Pick<ProductCard, 'id' | 'name' | 'stock' | 'variants'>; className?: string }) {
    const add = useAddToCart();
    const outOfStock = product.variants.length ? product.variants.every((v) => v.stock <= 0) : product.stock <= 0;
    if (outOfStock) return <span className={`btn btn-secondary btn-sm w-full z-above opacity-70 ${className}`} aria-disabled="true">Out of stock</span>;
    if (product.variants.length) {
        return <Link href={`/products/${product.id}`} className={`btn btn-secondary btn-sm w-full z-above ${className}`}>Choose options</Link>;
    }
    return (
        <button type="button" className={`btn btn-primary btn-sm w-full z-above ${className}`} aria-busy={add.isPending}
            onClick={(e) => { e.preventDefault(); add.mutate({ productId: product.id, name: product.name }); }}
            aria-label={`Add ${product.name} to cart`}>
            <Icon name="plus" className="w-4 h-4" />Add
        </button>
    );
}
