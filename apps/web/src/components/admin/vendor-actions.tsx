'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';

export function VendorActions({ id, approved, rate }: { id: string; approved: boolean; rate: number | null }) {
    const router = useRouter();
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    const run = async (fn: () => Promise<unknown>, message: string) => {
        setBusy(true);
        try { await fn(); toast(message); router.refresh(); } catch (e) { toast((e as Error).message, { tone: 'error' }); } finally { setBusy(false); }
    };
    return (
        <div className="flex flex-wrap items-center justify-end gap-2">
            <label className="flex items-center gap-1 text-xs text-ink-3">
                Rate
                <input type="number" step="0.5" min={0} max={50} defaultValue={rate !== null ? (rate * 100).toString() : ''} placeholder="12"
                    aria-label="Commission percent" className="input input-sm w-16 text-right"
                    onBlur={(e) => {
                        const value = e.target.value.trim();
                        const next = value === '' ? null : Number(value) / 100;
                        if (next === rate) return;
                        run(() => apiClient(`/admin/vendors/${id}/commission`, { method: 'PATCH', body: { rate: next } }), 'Commission updated');
                    }} />%
            </label>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => apiClient(`/admin/vendors/${id}/payouts/retry`, { method: 'POST' }), 'Payouts re-queued')}>Retry payouts</button>
            {approved
                ? <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => { if (confirm('Hide this vendor and its products from shoppers?')) run(() => apiClient(`/vendors/${id}/revoke`, { method: 'PATCH' }), 'Approval revoked'); }}>Revoke</button>
                : <button type="button" className="btn btn-primary btn-sm" aria-busy={busy} onClick={() => run(() => apiClient(`/vendors/${id}/approve`, { method: 'PATCH' }), 'Vendor approved - now live')}>Approve</button>}
        </div>
    );
}
