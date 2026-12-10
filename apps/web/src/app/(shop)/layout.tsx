import { SiteHeader } from '@/components/shell/site-header';
import { SiteFooter } from '@/components/shell/site-footer';
import { getCurrentUser, getDefaultAddress, getMarkets, SOCKET_URL } from '@/lib/data';

// The customer-facing shell: header with the markets mega-menu, and the footer.
// Account pages share it; the vendor and admin portals have their own shells.
export default async function ShopLayout({ children }: LayoutProps<'/'>) {
    const [markets, user, address] = await Promise.all([getMarkets(), getCurrentUser(), getDefaultAddress()]);
    return (
        <>
            <SiteHeader markets={markets} user={user} address={address} socketUrl={SOCKET_URL} />
            <main id="main">{children}</main>
            <SiteFooter markets={markets} />
        </>
    );
}
