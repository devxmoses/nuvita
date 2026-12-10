import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHead } from '@/components/dash/shell';
import { VendorOrdersTable } from '@/components/vendor/orders-table';
import { api } from '@/lib/api';
import { getActiveVendor } from '@/lib/vendor';
import type { VendorOrder } from '@/lib/types';

export const metadata: Metadata = { title: 'Orders' };

const TABS = [['', 'All'], ['PENDING', 'New'], ['ACCEPTED', 'Accepted'], ['SHIPPED', 'Shipped'], ['DELIVERED', 'Delivered'], ['CANCELLED', 'Cancelled']] as const;

export default async function VendorOrdersPage({ searchParams }: PageProps<'/vendor/orders'>) {
    const { status } = await searchParams;
    const vendor = (await getActiveVendor())!;
    const all = await api<VendorOrder[]>(`/orders/vendor/${vendor.id}`);
    const current = typeof status === 'string' ? status : '';
    const shown = current ? all.filter((o) => o.status === current) : all;
    return (
        <>
            <PageHead title="Orders" sub="Your part of each buyer's order. Move it forward as you pick, pack and ship; the buyer is notified at every step." />
            <nav className="tabbar mb-4" aria-label="Order status">
                {TABS.map(([value, label]) => (
                    <Link key={value} href={value ? `/vendor/orders?status=${value}` : '/vendor/orders'} className="tab" aria-selected={current === value} role="tab">
                        {label}<span className="n">{value ? all.filter((o) => o.status === value).length : all.length}</span>
                    </Link>
                ))}
            </nav>
            <VendorOrdersTable orders={shown} vendorName={vendor.name} />
        </>
    );
}
