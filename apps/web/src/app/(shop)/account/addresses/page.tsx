import type { Metadata } from 'next';
import { AddressBook } from '@/components/account/addresses';
import { getAddresses } from '@/lib/data';

export const metadata: Metadata = { title: 'Addresses' };

export default async function AddressesPage({ searchParams }: PageProps<'/account/addresses'>) {
    const [{ next }, addresses] = await Promise.all([searchParams, getAddresses()]);
    const target = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : undefined;
    return (
        <div>
            <h1 className="font-display text-4xl">Addresses</h1>
            <p className="mt-2 text-ink-3">Vendors quote delivery for the address you choose at checkout. Your default is used for prices across the store.</p>
            <AddressBook addresses={addresses} next={target} />
        </div>
    );
}
