'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Icon, type IconName } from '../icon';
import { LogoMark } from '../shell/logo';
import { logout } from '@/lib/actions/auth';

export interface NavGroup {
    label?: string;
    items: { href: string; label: string; icon: IconName; count?: number }[];
}

// The prototype's vendor/admin shell: a dark evergreen sidebar with grouped
// navigation, a slim top bar, and a drawer version of the sidebar on phones.
export function DashShell({ role, nav, org, user, children, topRight }: {
    role: string;
    nav: NavGroup[];
    org?: { name: string; color: string | null; logoUrl?: string | null; sub?: string };
    user: { name: string; email: string };
    children: React.ReactNode;
    topRight?: React.ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const path = usePathname();
    const initials = user.name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();

    const sidebar = (mobile: boolean) => (
        <>
            <div className="flex items-center gap-2.5 px-4 h-16 flex-none">
                <LogoMark light />
                <span className="font-display text-lg font-semibold text-white">Nuvita</span>
                <span className="text-2xs font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-[#dbe5df]">{role}</span>
                {mobile && <button type="button" className="ml-auto btn btn-icon btn-sm text-white/80 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close menu"><Icon name="x" className="w-4 h-4" /></button>}
            </div>
            {org && (
                <div className="mx-3 mb-3 p-2.5 rounded-lg bg-white/5 flex items-center gap-2.5">
                    {org.logoUrl
                        ? <img src={org.logoUrl} alt="" className="w-8 h-8 rounded-md object-cover flex-none" />
                        : <span className="w-8 h-8 rounded-md grid place-items-center text-white text-sm font-bold flex-none" style={{ background: org.color ?? '#2f7d53' }}>{org.name[0]}</span>}
                    <span className="min-w-0 flex-1"><span className="block text-sm text-white font-medium truncate">{org.name}</span>{org.sub && <span className="block text-2xs text-[#9fb2a8] truncate">{org.sub}</span>}</span>
                </div>
            )}
            <nav className="flex-1 overflow-auto px-3 pb-4" aria-label={`${role} navigation`} onClick={() => setOpen(false)}>
                {nav.map((group, i) => (
                    <div key={group.label ?? i}>
                        {group.label && <p className="px-2.5 mt-5 mb-1.5 text-2xs font-semibold uppercase tracking-wider text-[#7f948a]">{group.label}</p>}
                        <ul className="space-y-0.5">
                            {group.items.map((item) => {
                                const active = item.href === nav[0].items[0].href ? path === item.href : path.startsWith(item.href);
                                return (
                                    <li key={item.href}>
                                        <Link href={item.href} className="side-link" aria-current={active ? 'page' : undefined}>
                                            <Icon name={item.icon} className="w-4 h-4" />{item.label}
                                            {item.count ? <span className="count">{item.count}</span> : null}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>
            <div className="p-3 border-t border-white/10 flex-none">
                <div className="flex items-center gap-2.5 px-2 py-1.5">
                    <span className="w-8 h-8 rounded-full bg-white/15 text-white text-xs font-semibold grid place-items-center">{initials}</span>
                    <span className="min-w-0 flex-1"><span className="block text-sm text-white truncate">{user.name}</span><span className="block text-2xs text-[#9fb2a8] truncate">{user.email}</span></span>
                    <Link href="/" className="btn btn-icon btn-sm text-[#b9c6bf] hover:bg-white/10 hover:text-white" aria-label="Back to the marketplace" title="Back to the marketplace"><Icon name="external" className="w-4 h-4" /></Link>
                    <form action={logout}><button className="btn btn-icon btn-sm text-[#b9c6bf] hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out"><Icon name="logout" className="w-4 h-4" /></button></form>
                </div>
            </div>
        </>
    );

    return (
        <div className="lg:grid lg:grid-cols-[244px_minmax(0,1fr)] min-h-screen bg-paper">
            <a href="#main" className="skip-link">Skip to content</a>
            <aside className="dash-dark hidden lg:flex flex-col bg-brand-900 sticky top-0 h-screen">{sidebar(false)}</aside>
            <div className="min-w-0 flex flex-col">
                <header className="sticky top-0 z-30 h-14 bg-surface/95 backdrop-blur border-b border-line flex items-center gap-3 px-4 lg:px-6">
                    <button type="button" className="btn btn-ghost btn-icon btn-sm lg:hidden -ml-1" onClick={() => setOpen(true)} aria-label="Open navigation"><Icon name="menu" className="w-5 h-5" /></button>
                    <span className="text-sm text-ink-3 hidden sm:block">{role} · <span className="text-ink">{org?.name ?? 'Nuvita'}</span></span>
                    <div className="ml-auto flex items-center gap-2">{topRight}</div>
                </header>
                <main id="main" className="flex-1 px-4 lg:px-6 py-6 max-w-[1400px] w-full">{children}</main>
            </div>
            <div className={`overlay ${open ? 'is-open' : 'pointer-events-none'}`} onClick={() => setOpen(false)} aria-hidden="true" />
            <aside className={`drawer drawer-left dash-dark !bg-brand-900 !w-[280px] ${open ? 'is-open' : ''}`} aria-label="Navigation" inert={!open}>{sidebar(true)}</aside>
        </div>
    );
}

export function PageHead({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div><h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h1>{sub && <p className="text-sm text-ink-3 mt-1">{sub}</p>}</div>
            {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
    );
}
