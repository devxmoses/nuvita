import { formatDateTime } from '@/lib/format';
import type { TicketMessage } from '@/lib/types';

// The conversation, oldest first. Internal notes only ever reach this
// component for agents; they are drawn as notes so no one mistakes them for
// something the customer saw.
export function Thread({ messages, requesterId, viewer }: { messages: TicketMessage[]; requesterId: string; viewer: 'customer' | 'agent' }) {
    return (
        <ol className="space-y-4">
            {messages.map((m) => {
                const fromCustomer = m.authorId === requesterId;
                const mine = viewer === 'customer' ? fromCustomer : !fromCustomer;
                return (
                    <li key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${m.internal ? 'bg-accent-50 border border-accent/40' : mine ? 'bg-brand-50' : 'bg-surface border border-line'}`}>
                            <p className="text-xs text-ink-3 mb-1.5 flex flex-wrap gap-x-2">
                                <b className="text-ink font-semibold">{fromCustomer ? m.author.name : `${m.author.name} · Nuvita support`}</b>
                                <span>{formatDateTime(m.createdAt)}</span>
                                {m.internal && <span className="badge badge-deal">Internal note</span>}
                            </p>
                            <p className="whitespace-pre-line leading-relaxed text-ink-2">{m.body}</p>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}
