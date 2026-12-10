import type { Metadata } from 'next';
import { CartView } from '@/components/checkout/cart-view';
import { requireSession } from '@/lib/session';
import { getAddresses } from '@/lib/data';

export const metadata: Metadata = { title: 'Your cart' };

export default async function CartPage() {
    await requireSession('/cart');
    const addresses = await getAddresses();
    return <CartView addresses={addresses} />;
}
