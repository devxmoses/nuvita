'use client';

import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { Species } from '@/lib/types';

export function SpeciesActions({ species, approved }: { species: Species; approved: Species[] }) {
    const router = useRouter();
    const toast = useToast();
    const run = async (fn: () => Promise<unknown>, message: string) => {
        try { await fn(); toast(message); router.refresh(); } catch (e) { toast((e as Error).message, { tone: 'error' }); }
    };
    return (
        <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => run(() => apiClient(`/species/${species.id}/approve`, { method: 'PATCH' }), `${species.name} approved`)}>Approve</button>
            <select className="select select-sm w-auto" defaultValue="" aria-label={`Merge ${species.name} into`}
                onChange={(e) => { if (e.target.value && confirm(`Merge ${species.name} into the selected species? Product links move across.`)) run(() => apiClient(`/species/${species.id}/merge`, { method: 'POST', body: { targetId: e.target.value } }), 'Merged'); }}>
                <option value="">Merge into…</option>
                {approved.filter((s) => s.id !== species.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
        </div>
    );
}
