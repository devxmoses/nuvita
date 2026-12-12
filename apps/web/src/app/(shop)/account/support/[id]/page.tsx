import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { CATEGORY_LABEL, StatusBadge } from '@/components/support/badges';
import { Thread } from '@/components/support/thread';
import { CustomerReply } from '@/components/support/customer-reply';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { Ticket } from '@/lib/types';

export const metadata: Metadata = { title: 'Support request' };

const RESPONSE: Record<string, string> = { P1: 'within 1 hour', P2: 'within 4 hours', P3: 'within 1 day', P4: 'within 3 days' };

export default async function CustomerTicketPage({ params, searchParams }: PageProps<'/account/support/[id]'>) {
    const [{ id }, { created }] = await Promise.all([params, searchParams]);
    let ticket: Ticket;
    try {
        ticket = await api<Ticket>(`/support/tickets/${encodeURIComponent(id)}`);
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound();
        throw error;
    }
    return (
        <div>
            <Link href="/account/support" className="text-sm text-brand hover:underline">Back to your requests</Link>
            {created && (
                <div className="mt-4 p-4 rounded-lg bg-success-50 flex gap-3 text-sm">
                    <Icon name="check" className="w-5 h-5 text-success flex-none" />
                    <p><b>We&apos;ve got it.</b> Your reference is <span className="font-mono">{ticket.ref}</span>. We&apos;ll reply {RESPONSE[ticket.priority]}, and you&apos;ll get a notification when we do.</p>
                </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
                <h1 className="font-display text-3xl flex-1 min-w-[260px]">{ticket.subject}</h1>
                <StatusBadge status={ticket.status} customer />
            </div>
            <p className="mt-1 text-sm text-ink-3">
                <span className="font-mono">{ticket.ref}</span> · {CATEGORY_LABEL[ticket.category]} · opened {formatDateTime(ticket.createdAt)}
                {ticket.orderRef && <> · about order <Link className="text-brand hover:underline font-mono" href={`/account/orders/${ticket.orderId}`}>{ticket.orderRef}</Link></>}
            </p>
            <div className="mt-6 space-y-6 max-w-3xl">
                <Thread messages={ticket.messages ?? []} requesterId={ticket.requesterId} viewer="customer" />
                {!ticket.firstRespondedAt && ticket.status !== 'CLOSED' && (
                    <p className="text-sm text-ink-3 flex items-center gap-2"><Icon name="clock" className="w-4 h-4" />Waiting for our first reply - expected {RESPONSE[ticket.priority]} of opening.</p>
                )}
                <CustomerReply ticketId={ticket.id} closed={ticket.status === 'CLOSED'} />
            </div>
        </div>
    );
}
