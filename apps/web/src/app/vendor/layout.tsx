import { DashShell, type NavGroup } from '@/components/dash/shell';
import { VendorOnboarding } from '@/components/vendor/onboarding';
import { Icon } from '@/components/icon';
import { requireSession } from '@/lib/session';
import { getCurrentUser } from '@/lib/data';
import { getActiveVendor, getMyVendors } from '@/lib/vendor';
import { switchVendor } from '@/lib/actions/vendor';
import { api } from '@/lib/api';
import type { VendorOrder } from '@/lib/types';

export const metadata = { title: { default: 'Vendor portal', template: '%s | Nuvita vendor portal' } };

export default async function VendorLayout({ children }: LayoutProps<'/vendor'>) {
    await requireSession('/vendor');
    const [user, vendors, vendor] = await Promise.all([getCurrentUser(), getMyVendors(), getActiveVendor()]);
    if (!vendor || !user) return <VendorOnboarding />;

    const awaiting = await api<VendorOrder[]>(`/orders/vendor/${vendor.id}?status=PENDING`).catch(() => []);
    const nav: NavGroup[] = [
        { items: [{ href: '/vendor', label: 'Dashboard', icon: 'chart' }] },
        { label: 'Sell', items: [
            { href: '/vendor/orders', label: 'Orders', icon: 'truck', count: awaiting.length },
            { href: '/vendor/products', label: 'Products', icon: 'box' },
            { href: '/vendor/zones', label: 'Delivery areas', icon: 'pin' },
        ] },
        { label: 'Business', items: [
            { href: '/vendor/payouts', label: 'Payouts & statements', icon: 'wallet' },
            { href: '/vendor/settings', label: 'Storefront', icon: 'store' },
        ] },
    ];

    return (
        <DashShell role="Vendor" nav={nav} user={user}
            org={{ name: vendor.name, color: vendor.brandColor, logoUrl: vendor.logoUrl, sub: vendor.isApproved ? 'Live on Nuvita' : 'Awaiting approval' }}
            topRight={vendors.length > 1 ? (
                <form action={switchVendor} className="flex items-center gap-2">
                    <label htmlFor="vendor-switch" className="text-xs text-ink-3 hidden sm:block">Storefront</label>
                    <select id="vendor-switch" name="vendorId" defaultValue={vendor.id} className="select select-sm w-auto">
                        {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                    <button className="btn btn-secondary btn-sm">Switch</button>
                </form>
            ) : vendor.isApproved ? (
                <a href={`/vendors/${vendor.slug}`} className="btn btn-ghost btn-sm"><Icon name="external" className="w-4 h-4" />View storefront</a>
            ) : null}>
            {!vendor.isApproved && (
                <div className="mb-6 p-4 rounded-lg bg-warning-50 flex gap-3 text-sm">
                    <Icon name="clock" className="w-5 h-5 text-warning flex-none" />
                    <p><b>Your storefront is awaiting approval.</b> Shoppers will see it and its products once our team has verified your business. You can set everything up in the meantime.</p>
                </div>
            )}
            {children}
        </DashShell>
    );
}
