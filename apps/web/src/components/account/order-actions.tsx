'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { PayOrder, type PaymentMode } from '../checkout/payment';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';

// Shown on a PENDING order: finish paying, or cancel (which restocks everything).
export function PendingOrderActions({ orderId, total, mode, publishableKey }: { orderId: string; total: number; mode: PaymentMode; publishableKey: string }) {
    const router = useRouter();
    const toast = useToast();
    const [paying, setPaying] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    return (
        <div className="panel p-5 space-y-4">
            <div className="flex gap-2 text-sm"><Icon name="clock" className="w-5 h-5 text-warning flex-none" /><p><b>Awaiting payment.</b> Vendors start preparing your shipments once the order is paid.</p></div>
            {paying ? (
                <PayOrder orderId={orderId} total={total} mode={mode} publishableKey={publishableKey} onPaid={() => { toast('Payment received'); router.refresh(); }} />
            ) : (
                <div className="flex flex-wrap gap-2">
                    {mode !== 'disabled' && <button type="button" className="btn btn-primary" onClick={() => setPaying(true)}><Icon name="card" className="w-4 h-4" />Pay now</button>}
                    <button type="button" className="btn btn-secondary" aria-busy={cancelling} onClick={async () => {
                        if (!confirm('Cancel this order? Every shipment in it is cancelled and the items go back on sale.')) return;
                        setCancelling(true);
                        try {
                            await apiClient(`/orders/${orderId}/cancel`, { method: 'PATCH' });
                            toast('Order cancelled');
                            router.refresh();
                        } catch (e) {
                            toast((e as Error).message, { tone: 'error' });
                        } finally {
                            setCancelling(false);
                        }
                    }}>Cancel order</button>
                </div>
            )}
        </div>
    );
}

export function ReviewButton({ productId, productName }: { productId: string; productName: string }) {
    const [open, setOpen] = useState(false);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [done, setDone] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    if (done) return <span className="text-xs text-success inline-flex items-center gap-1"><Icon name="check" className="w-3.5 h-3.5" />Reviewed</span>;
    if (!open) return <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}><Icon name="star" className="w-3.5 h-3.5" />Review</button>;
    return (
        <form className="mt-3 p-3 rounded-lg border border-line bg-sunk/40 space-y-3 w-full" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
                await apiClient('/reviews', { method: 'POST', body: { productId, rating, comment: comment.trim() || undefined } });
                setDone(true);
            } catch (err) {
                setError((err as Error).message);
            } finally {
                setBusy(false);
            }
        }}>
            <fieldset>
                <legend className="field-label">Your rating for {productName}</legend>
                <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                        <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={n <= rating}
                            className={`text-2xl leading-none ${n <= rating ? 'text-[#b7791f]' : 'text-line-2'}`}>★</button>
                    ))}
                </div>
            </fieldset>
            <div>
                <label htmlFor={`rv-${productId}`} className="field-label">What did you think? (optional)</label>
                <textarea id={`rv-${productId}`} className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} />
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex gap-2 justify-end">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button>
                <button className="btn btn-primary btn-sm" aria-busy={busy}>Post review</button>
            </div>
        </form>
    );
}
