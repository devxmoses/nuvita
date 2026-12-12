import Link from 'next/link';
import { Icon } from './icon';
import type { Vendor } from '@/lib/types';

// The badge overlaps the cover's bottom edge, so it must sit OUTSIDE the cover's
// overflow-hidden box (which only clips the zooming photo) - inside it, the
// lower half of the badge was cut off.
export function VendorCard({ vendor }: { vendor: Vendor & { _count?: { products?: number } } }) {
    return (
        <Link href={`/vendors/${vendor.slug}`} className="group panel overflow-hidden block hover:border-line-2 transition">
            <div className="relative">
                <div className="h-28 bg-sunk overflow-hidden">
                    {vendor.coverImageUrl && <img src={vendor.coverImageUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-700" loading="lazy" />}
                </div>
                {vendor.logoUrl ? (
                    <img src={vendor.logoUrl} alt="" className="absolute -bottom-6 left-4 w-12 h-12 rounded-lg object-cover border-2 border-surface bg-surface shadow-pop" />
                ) : (
                    <span className="absolute -bottom-6 left-4 w-12 h-12 rounded-lg grid place-items-center text-white font-display text-xl border-2 border-surface shadow-pop" style={{ background: vendor.brandColor ?? '#1f4d3a' }} aria-hidden="true">
                        {vendor.name.charAt(0)}
                    </span>
                )}
            </div>
            <div className="p-4 pt-8">
                <p className="font-semibold flex items-center gap-1.5">{vendor.name}{vendor.isApproved && <Icon name="shield" className="w-4 h-4 text-brand" title="Verified vendor" />}</p>
                <p className="text-xs text-ink-3 mt-0.5">{vendor.city}{vendor._count?.products !== undefined && ` · ${vendor._count.products} products`}</p>
                <p className="text-sm text-ink-2 mt-2 clamp-2">{vendor.tagline}</p>
            </div>
        </Link>
    );
}
