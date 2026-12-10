'use client';

import { useMemo, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { money } from '@/lib/format';

export type PaymentMode = 'stripe' | 'demo' | 'disabled';

// Pays one pending order. Card details go from Stripe's own iframe straight to
// Stripe; this app only ever sees the PaymentIntent's client secret.
export function PayOrder({ orderId, total, mode, publishableKey, onPaid }: {
    orderId: string; total: number; mode: PaymentMode; publishableKey: string; onPaid: () => void;
}) {
    if (mode === 'demo') return <DemoPay orderId={orderId} total={total} onPaid={onPaid} />;
    if (mode === 'disabled') {
        return (
            <div className="p-4 rounded-lg bg-info-50 text-sm flex gap-2">
                <Icon name="info" className="w-4 h-4 text-info flex-none mt-0.5" />
                <p>Your order is placed and waiting for payment. Card payments are not configured on this server yet.</p>
            </div>
        );
    }
    return <StripePay orderId={orderId} total={total} publishableKey={publishableKey} onPaid={onPaid} />;
}

function DemoPay({ orderId, total, onPaid }: { orderId: string; total: number; onPaid: () => void }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    return (
        <div className="space-y-3">
            <div className="p-4 rounded-lg bg-accent-50 text-sm flex gap-2">
                <Icon name="info" className="w-4 h-4 text-accent-700 flex-none mt-0.5" />
                <p><b>Demo payments are on.</b> No card is charged; the order is marked paid so the vendors can fulfil it.</p>
            </div>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button type="button" className="btn btn-primary btn-lg w-full" aria-busy={busy} onClick={async () => {
                setBusy(true);
                setError('');
                try {
                    await apiClient(`/payments/${orderId}/demo-confirm`, { method: 'POST' });
                    onPaid();
                } catch (e) {
                    setError((e as Error).message);
                    setBusy(false);
                }
            }}><Icon name="lock" className="w-4 h-4" />Pay {money(total)} (demo)</button>
        </div>
    );
}

function StripePay({ orderId, total, publishableKey, onPaid }: { orderId: string; total: number; publishableKey: string; onPaid: () => void }) {
    const stripePromise = useMemo(() => loadStripe(publishableKey), [publishableKey]);
    const [secret, setSecret] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    if (!secret) {
        return (
            <div className="space-y-3">
                {error && <p role="alert" className="text-sm text-danger">{error}</p>}
                <button type="button" className="btn btn-primary btn-lg w-full" aria-busy={loading} onClick={async () => {
                    setLoading(true);
                    try {
                        const { clientSecret } = await apiClient<{ clientSecret: string }>('/payments/create-intent', { method: 'POST', body: { orderId } });
                        setSecret(clientSecret);
                    } catch (e) {
                        setError((e as Error).message);
                    } finally {
                        setLoading(false);
                    }
                }}><Icon name="card" className="w-4 h-4" />Pay {money(total)} by card</button>
            </div>
        );
    }
    return (
        <Elements stripe={stripePromise} options={{ clientSecret: secret, appearance: { theme: 'stripe', variables: { colorPrimary: '#1f4d3a', borderRadius: '6px', fontFamily: 'Instrument Sans, system-ui, sans-serif' } } }}>
            <CardForm orderId={orderId} total={total} onPaid={onPaid} />
        </Elements>
    );
}

function CardForm({ orderId, total, onPaid }: { orderId: string; total: number; onPaid: () => void }) {
    const stripe = useStripe();
    const elements = useElements();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    return (
        <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (!stripe || !elements) return;
            setBusy(true);
            setError('');
            const result = await stripe.confirmPayment({
                elements,
                redirect: 'if_required',
                confirmParams: { return_url: `${window.location.origin}/account/orders/${orderId}?placed=1` },
            });
            if (result.error) {
                setError(result.error.message ?? 'The payment did not go through.');
                setBusy(false);
                return;
            }
            // ask the API to read the result from Stripe now, rather than wait for the webhook
            await apiClient(`/payments/${orderId}/sync`, { method: 'POST' }).catch(() => undefined);
            onPaid();
        }}>
            <PaymentElement />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <button className="btn btn-primary btn-lg w-full" disabled={!stripe} aria-busy={busy}><Icon name="lock" className="w-4 h-4" />Pay {money(total)}</button>
            <p className="text-2xs text-ink-3 text-center">Test card 4242 4242 4242 4242, any future date and CVC.</p>
        </form>
    );
}
