import Link from 'next/link';
import { LogoMark } from './logo';
import type { Market } from '@/lib/types';

export function SiteFooter({ markets }: { markets: Market[] }) {
    return (
        <footer className="relative mt-24 border-t border-line bg-surface overflow-hidden">
            <svg className="absolute inset-x-0 bottom-0 w-full h-[300px] md:inset-0 md:h-full pointer-events-none" viewBox="0 0 1440 460" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
                <path d="M1130 460C1190 360 1330 318 1460 352V460Z" fill="#e3f1e8" />
                <g fill="none" stroke="#3e9a68" strokeLinecap="round">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                        <path key={i} d={`M${560 + i * 40} ${480 + i * 6}C${780 + i * 30} ${360 + i * 10} ${980 + i * 20} ${470 + i * 8} ${1460} ${250 + i * 28}`} strokeWidth="1.2" opacity={0.28 - i * 0.04} />
                    ))}
                </g>
            </svg>
            <div className="relative max-w-shell mx-auto px-4 md:px-6 py-14 grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
                <div>
                    <div className="flex items-center gap-2"><LogoMark /><span className="font-display text-[22px] font-semibold">Nuvita</span></div>
                    <p className="mt-3 text-sm text-ink-3 max-w-xs leading-relaxed">One marketplace for the household, its animals and the farm that feeds it. Independent vendors, verified and tracked.</p>
                </div>
                <div>
                    <h2 className="text-sm font-semibold">Shop</h2>
                    <ul className="mt-3 space-y-2 text-sm text-ink-2">
                        {markets.map((m) => <li key={m.id}><Link className="hover:text-ink hover:underline" href={`/shop?market=${m.slug}`}>{m.name}</Link></li>)}
                        <li><Link className="hover:text-ink hover:underline" href="/shop?deals=1">Deals</Link></li>
                    </ul>
                </div>
                <div>
                    <h2 className="text-sm font-semibold">Your account</h2>
                    <ul className="mt-3 space-y-2 text-sm text-ink-2">
                        <li><Link className="hover:text-ink hover:underline" href="/account/orders">Orders & tracking</Link></li>
                        <li><Link className="hover:text-ink hover:underline" href="/account/addresses">Addresses</Link></li>
                        <li><Link className="hover:text-ink hover:underline" href="/account/wishlist">Saved items</Link></li>
                        <li><Link className="hover:text-ink hover:underline" href="/help">Help & returns</Link></li>
                    </ul>
                </div>
                <div>
                    <h2 className="text-sm font-semibold">Sell</h2>
                    <ul className="mt-3 space-y-2 text-sm text-ink-2">
                        <li><Link className="hover:text-ink hover:underline" href="/vendor">Vendor portal</Link></li>
                        <li><Link className="hover:text-ink hover:underline" href="/vendors">Our vendors</Link></li>
                    </ul>
                </div>
            </div>
            <div className="relative border-t border-line">
                <div className="max-w-shell mx-auto px-4 md:px-6 h-14 flex items-center justify-between text-xs text-ink-3">
                    <span>© {new Date().getFullYear()} Nuvita Marketplace</span>
                    <span>Prices in USD · Secure payments by Stripe</span>
                </div>
            </div>
        </footer>
    );
}
