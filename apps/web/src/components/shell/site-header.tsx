import Link from 'next/link';
import { Suspense } from 'react';
import { Icon } from '../icon';
import { Logo } from './logo';
import { MegaNav } from './mega-nav';
import { SearchBox } from './search-box';
import { HeaderActions } from './header-actions';
import { MobileNav } from './mobile-nav';
import type { Address, Market, User } from '@/lib/types';

export function SiteHeader({ markets, user, address, socketUrl }: { markets: Market[]; user: User | null; address: Address | null; socketUrl: string }) {
    const deliveringTo = address ? `${address.city} ${address.postalCode ?? ''}`.trim() : undefined;
    return (
        <header className="sticky top-0 z-40 bg-surface/95 backdrop-blur border-b border-line">
            <a href="#main" className="skip-link">Skip to content</a>
            <div className="hidden md:block bg-brand-900 text-[#cfdcd5] text-xs">
                <div className="max-w-shell mx-auto px-6 h-9 flex items-center gap-6">
                    <Link href={user ? '/account/addresses' : '/login'} className="inline-flex items-center gap-1.5 hover:text-white">
                        <Icon name="pin" className="w-3.5 h-3.5" />
                        {deliveringTo ? <>Delivering to <b className="text-white font-semibold">{deliveringTo}</b></> : 'Sign in to see delivery to your address'}
                        <Icon name="chevronDown" className="w-3 h-3" />
                    </Link>
                    <span className="hidden lg:inline-flex items-center gap-1.5"><Icon name="shield" className="w-3.5 h-3.5" />Every vendor verified · Buyer protection on every order</span>
                    <nav className="ml-auto flex items-center gap-5" aria-label="Utility">
                        <Link className="hover:text-white" href="/account/orders">Track an order</Link>
                        <Link className="hover:text-white" href="/vendor">Sell on Nuvita</Link>
                        {user?.isAdmin && <Link className="hover:text-white" href="/admin">Admin</Link>}
                        <Link className="hover:text-white" href="/help">Help</Link>
                    </nav>
                </div>
            </div>
            <div className="relative">
                <HeaderArt />
                <div className="relative max-w-shell mx-auto px-4 md:px-6 h-16 flex items-center gap-3 md:gap-6">
                    <Logo />
                    <div className="flex-1 max-w-2xl hidden md:block">
                        <Suspense fallback={<div className="h-11 rounded-md border border-line-2 bg-surface" />}>
                            <SearchBox markets={markets} />
                        </Suspense>
                    </div>
                    <HeaderActions socketUrl={socketUrl} firstName={user?.name.split(' ')[0]} />
                </div>
            </div>
            <Suspense>
                <MobileNav markets={markets} deliveringTo={deliveringTo} />
            </Suspense>
            <nav className="hidden md:block border-t border-line" aria-label="Markets">
                <MegaNav markets={markets} />
            </nav>
        </header>
    );
}

// The faint furrow lines from the prototype's header: decorative only
function HeaderArt() {
    return (
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
            <svg className="hidden md:block absolute right-0 top-0 h-full w-[560px]" viewBox="0 0 560 64" preserveAspectRatio="xMaxYMid slice">
                <path d="M440 64C478 40 520 34 560 42V64Z" fill="#e3f1e8" />
                <g opacity=".85"><path d="M508 22c-3-9 1-17 11-20 3 10-2 18-11 20Z" fill="#bfe0cb" /><path d="M508.5 21c2-5 4.5-9.5 8.5-13" stroke="#3e9a68" strokeOpacity=".6" strokeWidth="1" fill="none" strokeLinecap="round" /></g>
            </svg>
            <svg className="hidden md:block absolute right-0 top-0 h-full w-[70%] max-w-[1000px]" viewBox="0 0 1000 64" preserveAspectRatio="xMaxYMid slice" overflow="visible">
                <g fill="none" stroke="#3e9a68" strokeLinecap="round">
                    <path d="M-10 60C400 60 840 62 905 60C950 58 985 48 1006 34" strokeWidth="1.3" opacity=".3" />
                    <path d="M-10 65C400 65 850 67 915 65C958 63 990 54 1006 44" strokeWidth="1.3" opacity=".18" />
                </g>
            </svg>
        </div>
    );
}
