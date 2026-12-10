import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { StorefrontForm } from '@/components/vendor/storefront-form';
import { getActiveVendor } from '@/lib/vendor';

export const metadata: Metadata = { title: 'Storefront' };

export default async function SettingsPage() {
    const vendor = (await getActiveVendor())!;
    return (
        <>
            <PageHead title="Storefront" sub="How shoppers see your business on your storefront page and on product pages." />
            <StorefrontForm vendor={vendor} />
        </>
    );
}
