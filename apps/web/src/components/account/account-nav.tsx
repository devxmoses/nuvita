'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '../icon';

const LINKS: [string, string, IconName][] = [
    ['/account', 'Overview', 'home'],
    ['/account/orders', 'Orders', 'truck'],
    ['/account/reviews', 'Reviews', 'star'],
    ['/account/wishlist', 'Saved items', 'heart'],
    ['/account/addresses', 'Addresses', 'pin'],
    ['/account/support', 'Help & support', 'message'],
    ['/account/notifications', 'Notifications', 'bell'],
    ['/account/profile', 'Profile', 'user'],
];

export function AccountNav() {
    const path = usePathname();
    return (
        <nav className="mt-4 flex lg:flex-col gap-1 overflow-x-auto" aria-label="Account">
            {LINKS.map(([href, label, icon]) => {
                const active = href === '/account' ? path === href : path.startsWith(href);
                return <Link key={href} href={href} className="side-link whitespace-nowrap" aria-current={active ? 'page' : undefined}><Icon name={icon} className="w-4 h-4" />{label}</Link>;
            })}
        </nav>
    );
}
