'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../icon';
import { CartDrawer } from './cart-drawer';
import { NotificationBell } from './notification-bell';
import { useCartCount } from '@/lib/hooks';
import { useSession } from '../providers';
import { logout } from '@/lib/actions/auth';
import { Portal } from '../portal';

export function HeaderActions({ socketUrl, firstName }: { socketUrl: string; firstName?: string }) {
    const session = useSession();
    const count = useCartCount();
    const [cartOpen, setCartOpen] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const [bump, setBump] = useState(false);
    const previous = useRef(count);

    useEffect(() => {
        if (count > previous.current) { setBump(true); setTimeout(() => setBump(false), 450); }
        previous.current = count;
    }, [count]);

    useEffect(() => {
        const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
        document.addEventListener('click', onClick);
        return () => document.removeEventListener('click', onClick);
    }, []);

    return (
        <div className="ml-auto flex items-center gap-0.5 md:gap-2 -mr-2 md:mr-0 md:pl-4">
            {session ? (
                <div ref={menuRef} className="relative">
                    <button type="button" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} className="btn btn-ghost h-11 px-2.5 gap-2.5">
                        <Icon name="user" />
                        <span className="hidden lg:block text-left leading-tight">
                            <span className="block text-2xs text-ink-3 font-normal">Hello, {firstName ?? 'there'}</span>
                            <span className="text-[13px]">Account</span>
                        </span>
                    </button>
                    {menuOpen && (
                        <div className="popover right-0 top-[calc(100%+6px)] w-60 p-2"
                            // close on a link click only: closing on any click would unmount the
                            // sign-out form mid-click, before the browser submits it
                            onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setMenuOpen(false); }}>
                            <Link className="side-link" href="/account"><Icon name="user" className="w-4 h-4" />Your account</Link>
                            <Link className="side-link" href="/account/orders"><Icon name="truck" className="w-4 h-4" />Orders</Link>
                            <Link className="side-link" href="/account/wishlist"><Icon name="heart" className="w-4 h-4" />Saved items</Link>
                            <Link className="side-link" href="/vendor"><Icon name="store" className="w-4 h-4" />{session.isVendor ? 'Vendor portal' : 'Sell on Nuvita'}</Link>
                            <Link className="side-link" href="/account/support"><Icon name="message" className="w-4 h-4" />Help & support</Link>
                            {(session.isSupport || session.isAdmin) && <Link className="side-link" href="/support"><Icon name="users" className="w-4 h-4" />Support desk</Link>}
                            {session.isAdmin && <Link className="side-link" href="/admin"><Icon name="settings" className="w-4 h-4" />Admin console</Link>}
                            <form action={logout} className="border-t border-line mt-2 pt-2">
                                <button className="side-link w-full"><Icon name="logout" className="w-4 h-4" />Sign out</button>
                            </form>
                        </div>
                    )}
                </div>
            ) : (
                <Link href="/login" className="btn btn-ghost h-11 px-2.5 gap-2.5">
                    <Icon name="user" />
                    <span className="hidden lg:block text-left leading-tight">
                        <span className="block text-2xs text-ink-3 font-normal">Hello, sign in</span>
                        <span className="text-[13px]">Account</span>
                    </span>
                </Link>
            )}
            <span className="hidden lg:block w-px h-7 bg-line mx-1" aria-hidden="true" />
            {session && <NotificationBell socketUrl={socketUrl} />}
            <Link href="/account/wishlist" className="btn btn-ghost btn-icon hidden sm:inline-flex" aria-label="Saved items"><Icon name="heart" /></Link>
            <button type="button" className="btn btn-ghost px-2.5 relative" onClick={() => setCartOpen(true)} aria-label={`Cart, ${count} items`}>
                <Icon name="cart" className="w-[22px] h-[22px]" />
                {count > 0 && (
                    <span className={`absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-ink text-[11px] font-bold grid place-items-center tabular ${bump ? 'bump' : ''}`}>{count}</span>
                )}
            </button>
            {session && <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />}
            {!session && cartOpen && <SignInPrompt onClose={() => setCartOpen(false)} />}
        </div>
    );
}

function SignInPrompt({ onClose }: { onClose: () => void }) {
    return (
        <Portal>
            <div className="overlay is-open" onClick={onClose} aria-hidden="true" />
            <aside className="drawer is-open" aria-label="Your cart">
                <div className="flex items-center justify-between px-5 h-16 border-b border-line">
                    <h2 className="text-lg font-semibold">Your cart</h2>
                    <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
                </div>
                <div className="p-10 text-center">
                    <p className="font-semibold">Sign in to see your cart</p>
                    <p className="mt-1 text-sm text-ink-3">Your cart is saved to your account, so it follows you across devices.</p>
                    <div className="mt-5 flex justify-center gap-2">
                        <Link href="/login" className="btn btn-primary">Sign in</Link>
                        <Link href="/register" className="btn btn-secondary">Create account</Link>
                    </div>
                </div>
            </aside>
        </Portal>
    );
}
