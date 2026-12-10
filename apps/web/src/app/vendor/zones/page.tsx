import type { Metadata } from 'next';
import { PageHead } from '@/components/dash/shell';
import { ZonesEditor } from '@/components/vendor/zones-editor';
import { api } from '@/lib/api';
import { getActiveVendor } from '@/lib/vendor';
import type { DeliveryZone } from '@/lib/types';

export const metadata: Metadata = { title: 'Delivery areas' };

export default async function ZonesPage() {
    const vendor = (await getActiveVendor())!;
    const zones = await api<DeliveryZone[]>(`/vendors/${vendor.id}/delivery-zones`);
    return (
        <>
            <PageHead title="Delivery areas" sub="Where you deliver and what you charge. The most specific area covering a buyer's address wins: a city beats its state, which beats the whole country." />
            <ZonesEditor vendorId={vendor.id} zones={zones} />
        </>
    );
}
