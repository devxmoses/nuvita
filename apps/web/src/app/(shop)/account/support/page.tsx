import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { StatusBadge } from '@/components/support/badges';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Ticket } from '@/lib/types';

export const metadata: Metadata = { title: 'Help & support' };

export default async function SupportTicketsPage() {
    const tickets = await api<Ticket[]>('/support/tickets');
    return (
        <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <h1 className="font-display text-4xl">Help & support</h1>
                    <p className="mt-2 text-ink-3">Most answers are in the <Link href="/help" className="text-brand hover:underline">help centre</Link>. For anything else, our team replies within the time shown on your ticket.</p>
                </div>
                <Link href="/account/support/new" className="btn btn-primary"><Icon name="plus" className="w-4 h-4" />Contact support</Link>
            </div>
            {tickets.length === 0 ? (
                <div className="mt-6 panel p-10 text-center">
                    <Icon name="message" className="w-8 h-8 mx-auto text-ink-3" />
                    <p className="mt-3 font-semibold">No support requests yet</p>
                    <p className="text-sm text-ink-3 mt-1">If something isn&apos;t right with an order, delivery or your account, we&apos;re here.</p>
                </div>
            ) : (
                <ul className="mt-6 space-y-3">
                    {tickets.map((t) => (
                        <li key={t.id}>
                            <Link href={`/account/support/${t.id}`} className="panel p-4 flex flex-wrap items-center gap-x-5 gap-y-2 hover:border-line-2">
                                <span className="font-mono text-sm">{t.ref}</span>
                                <span className="font-medium flex-1 min-w-[200px]">{t.subject}</span>
                                {t.orderRef && <span className="text-xs text-ink-3 font-mono">{t.orderRef}</span>}
                                <StatusBadge status={t.status} customer />
                                <span className="text-xs text-ink-3">updated {timeAgo(t.updatedAt)}</span>
                                <Icon name="chevronRight" className="w-4 h-4 text-ink-3" />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
