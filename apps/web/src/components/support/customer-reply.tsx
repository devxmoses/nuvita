'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';

export function CustomerReply({ ticketId, closed }: { ticketId: string; closed: boolean }) {
    const router = useRouter();
    const toast = useToast();
    const [body, setBody] = useState('');
    const [busy, setBusy] = useState(false);
    if (closed) return <p className="panel p-4 text-sm text-ink-3">This ticket is closed. If you need more help, open a new ticket and mention its reference.</p>;
    return (
        <div className="panel p-4 space-y-3">
            <form className="space-y-3" onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                try {
                    await apiClient(`/support/tickets/${ticketId}/messages`, { method: 'POST', body: { body } });
                    setBody('');
                    router.refresh();
                } catch (err) {
                    toast((err as Error).message, { tone: 'error' });
                } finally {
                    setBusy(false);
                }
            }}>
                <label className="field-label" htmlFor="reply">Reply</label>
                <textarea id="reply" className="textarea" rows={3} value={body} onChange={(e) => setBody(e.target.value)} required maxLength={5000} />
                <div className="flex justify-between gap-2">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={async () => {
                        if (!confirm('Close this ticket? You can always open a new one.')) return;
                        await apiClient(`/support/tickets/${ticketId}/close`, { method: 'PATCH' });
                        toast('Ticket closed - thanks for letting us know');
                        router.refresh();
                    }}>My problem is solved</button>
                    <button className="btn btn-primary btn-sm" aria-busy={busy}>Send reply</button>
                </div>
            </form>
        </div>
    );
}
