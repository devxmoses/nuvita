'use client';

import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';

export function ConnectButton({ vendorId, connected }: { vendorId: string; connected: boolean }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    return (
        <button type="button" className="btn btn-primary" aria-busy={busy} onClick={async () => {
            setBusy(true);
            try {
                const { url } = await apiClient<{ url: string }>(`/vendors/${vendorId}/payouts/onboarding`, { method: 'POST' });
                window.location.assign(url);
            } catch (e) {
                toast((e as Error).message, { tone: 'error' });
                setBusy(false);
            }
        }}>
            <Icon name="external" className="w-4 h-4" />{connected ? 'Continue Stripe setup' : 'Set up payouts with Stripe'}
        </button>
    );
}

export function StatementCsv({ filename, rows }: { filename: string; rows: (string | number)[][] }) {
    return (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
            const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
            const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: filename });
            a.click();
        }}><Icon name="download" className="w-4 h-4" />Download CSV</button>
    );
}
