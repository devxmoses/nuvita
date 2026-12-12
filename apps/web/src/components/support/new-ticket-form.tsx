'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { CATEGORY_LABEL } from './badges';
import type { Order, Ticket, TicketCategory, TicketImpact } from '@/lib/types';
import { orderRef, formatDate } from '@/lib/format';

const IMPACT: { value: TicketImpact; label: string; hint: string }[] = [
    { value: 'BLOCKED', label: "I can't continue", hint: 'Checkout, payment or sign-in is stopped' },
    { value: 'DEGRADED', label: 'Something is wrong', hint: 'It works, but not as it should' },
    { value: 'QUESTION', label: 'I have a question', hint: 'Nothing is broken' },
];

// Asks only what support needs to act without a back-and-forth: what it is
// about, how badly it affects you, which order, and the error reference if
// there was one. The answers set the ticket's priority.
export function NewTicketForm({ orders, initial }: { orders: Order[]; initial: { orderId?: string; category?: string; ref?: string } }) {
    const router = useRouter();
    const [category, setCategory] = useState<TicketCategory>((initial.category as TicketCategory) ?? (initial.orderId ? 'ORDER' : 'ORDER'));
    const [impact, setImpact] = useState<TicketImpact>('DEGRADED');
    const [orderId, setOrderId] = useState(initial.orderId ?? '');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [requestId, setRequestId] = useState(initial.ref ?? '');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    return (
        <form className="mt-6 panel p-5 grid gap-5 max-w-2xl" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
                const ticket = await apiClient<Ticket>('/support/tickets', {
                    method: 'POST',
                    body: { subject, category, impact, body, orderId: orderId || undefined, requestId: requestId.trim() || undefined },
                });
                router.push(`/account/support/${ticket.id}?created=1`);
            } catch (err) {
                setError((err as Error).message);
                setBusy(false);
            }
        }}>
            <div>
                <label className="field-label" htmlFor="t-cat">What is it about?</label>
                <select id="t-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)}>
                    {Object.entries(CATEGORY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </div>
            <fieldset>
                <legend className="field-label">How is it affecting you?</legend>
                <div className="grid sm:grid-cols-3 gap-2">
                    {IMPACT.map((i) => (
                        <label key={i.value} className="option-card !p-3">
                            <input type="radio" className="radio mt-0.5" name="impact" checked={impact === i.value} onChange={() => setImpact(i.value)} />
                            <span className="text-sm"><b className="block">{i.label}</b><span className="text-xs text-ink-3">{i.hint}</span></span>
                        </label>
                    ))}
                </div>
            </fieldset>
            {orders.length > 0 && (
                <div>
                    <label className="field-label" htmlFor="t-order">Which order? <span className="font-normal text-ink-3">(optional)</span></label>
                    <select id="t-order" className="select" value={orderId} onChange={(e) => setOrderId(e.target.value)}>
                        <option value="">Not about a specific order</option>
                        {orders.map((o) => <option key={o.id} value={o.id}>{orderRef(o.id)} · {formatDate(o.createdAt)} · {o.vendorOrders.length} shipments</option>)}
                    </select>
                </div>
            )}
            <div>
                <label className="field-label" htmlFor="t-subject">Subject</label>
                <input id="t-subject" className="input" value={subject} onChange={(e) => setSubject(e.target.value)} required minLength={4} maxLength={140} placeholder="One line, e.g. Ridgeway part of my order hasn't moved" />
            </div>
            <div>
                <label className="field-label" htmlFor="t-body">What happened?</label>
                <textarea id="t-body" className="textarea" rows={6} value={body} onChange={(e) => setBody(e.target.value)} required minLength={10} maxLength={5000}
                    placeholder="What you were doing, what you expected, and what happened instead. Exact error messages help." />
            </div>
            <div>
                <label className="field-label" htmlFor="t-ref">Support reference <span className="font-normal text-ink-3">(optional)</span></label>
                <input id="t-ref" className="input font-mono" value={requestId} onChange={(e) => setRequestId(e.target.value)} maxLength={64} placeholder="Shown on error messages, e.g. 5c1d8e3f" />
                <p className="field-hint">If you saw an error, its reference lets us find exactly what happened.</p>
            </div>
            {error && <p role="alert" className="text-sm text-danger flex gap-2"><Icon name="alert" className="w-4 h-4 flex-none mt-0.5" />{error}</p>}
            <div className="flex justify-end"><button className="btn btn-primary" aria-busy={busy}>Send to support</button></div>
        </form>
    );
}
