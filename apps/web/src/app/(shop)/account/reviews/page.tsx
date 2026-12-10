import type { Metadata } from 'next';
import Link from 'next/link';
import { ReviewButton } from '@/components/account/order-actions';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Reviews' };

export default async function ReviewsPage() {
    const pending = await api<{ productId: string; productName: string; createdAt: string }[]>('/reviews/pending');
    return (
        <div>
            <h1 className="font-display text-4xl">Reviews</h1>
            <p className="mt-2 text-ink-3">Products from your delivered orders that you have not reviewed yet. Every review on Nuvita is a verified purchase.</p>
            {pending.length === 0 ? (
                <p className="mt-6 panel p-8 text-center text-sm text-ink-3">You are all caught up.</p>
            ) : (
                <ul className="mt-6 panel divide-line">
                    {pending.map((p) => (
                        <li key={p.productId} className="p-4 flex flex-wrap items-center gap-3">
                            <div className="flex-1 min-w-[200px]">
                                <Link href={`/products/${p.productId}`} className="font-medium hover:underline">{p.productName}</Link>
                                <p className="text-xs text-ink-3">Ordered {formatDate(p.createdAt)}</p>
                            </div>
                            <ReviewButton productId={p.productId} productName={p.productName} />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
