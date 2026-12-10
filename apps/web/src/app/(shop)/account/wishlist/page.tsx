import type { Metadata } from 'next';
import { Wishlist } from '@/components/account/wishlist';

export const metadata: Metadata = { title: 'Saved items' };

export default function WishlistPage() {
    return (
        <div>
            <h1 className="font-display text-4xl">Saved items</h1>
            <p className="mt-2 text-ink-3">Saved on this device.</p>
            <Wishlist />
        </div>
    );
}
