import type { Metadata } from 'next';
import { Checkout } from '@/components/checkout/checkout';
import { requireSession } from '@/lib/session';
import { getAddresses } from '@/lib/data';
import { publicApi } from '@/lib/api';

export const metadata: Metadata = { title: 'Checkout' };

export default async function CheckoutPage({ searchParams }: PageProps<'/checkout'>) {
    await requireSession('/checkout');
    const [{ address }, addresses, payments] = await Promise.all([
        searchParams,
        getAddresses(),
        publicApi<{ mode: 'stripe' | 'demo' | 'disabled' }>('/payments/config', 0).catch(() => ({ mode: 'disabled' as const })),
    ]);
    const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';
    // card payments need both halves: the API's secret key and our publishable key
    const mode = payments.mode === 'stripe' && !publishableKey ? 'disabled' : payments.mode;
    return <Checkout addresses={addresses} initialAddressId={typeof address === 'string' ? address : undefined} mode={mode} publishableKey={publishableKey} />;
}
