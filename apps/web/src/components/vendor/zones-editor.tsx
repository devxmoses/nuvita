'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { apiClient } from '@/lib/client';
import { money } from '@/lib/format';
import { useToast } from '../providers';
import type { DeliveryZone } from '@/lib/types';

// A vendor's delivery areas. Each is a country, optionally narrowed to a state
// and a city, with a fee and an optional free-delivery threshold. At checkout
// the most specific area covering the buyer's address sets the price.
export function ZonesEditor({ vendorId, zones }: { vendorId: string; zones: DeliveryZone[] }) {
    const router = useRouter();
    const toast = useToast();
    const [draft, setDraft] = useState({ name: '', country: 'US', state: '', city: '', fee: '', freeAbove: '' });
    const run = async (fn: () => Promise<unknown>, message: string) => {
        try { await fn(); toast(message); router.refresh(); return true; } catch (e) { toast((e as Error).message, { tone: 'error' }); return false; }
    };
    return (
        <div className="space-y-6">
            <div className="panel overflow-x-auto">
                <table className="table">
                    <thead><tr><th>Area</th><th>Covers</th><th className="num">Fee</th><th className="num">Free over</th><th>Status</th><th /></tr></thead>
                    <tbody>
                        {zones.map((z) => (
                            <tr key={z.id}>
                                <td className="font-medium">{z.name}</td>
                                <td className="text-ink-2">{[z.city, z.state, z.country].filter(Boolean).join(', ')}<span className="block text-2xs text-ink-3">{z.city ? 'city' : z.state ? 'whole state' : 'whole country'}</span></td>
                                <td className="num">{z.fee ? money(z.fee) : 'Free'}</td>
                                <td className="num">{z.freeAbove !== null ? money(z.freeAbove) : '—'}</td>
                                <td>
                                    <label className="inline-flex items-center gap-2 text-sm">
                                        <input type="checkbox" className="switch" checked={z.isActive} onChange={(e) => run(() => apiClient(`/delivery-zones/${z.id}`, { method: 'PATCH', body: { isActive: e.target.checked } }), e.target.checked ? 'Area enabled' : 'Area paused')} />
                                        {z.isActive ? 'On' : 'Paused'}
                                    </label>
                                </td>
                                <td className="text-right"><button type="button" className="btn btn-ghost btn-sm text-danger" aria-label={`Delete ${z.name}`}
                                    onClick={() => { if (confirm(`Stop delivering to ${z.name}?`)) run(() => apiClient(`/delivery-zones/${z.id}`, { method: 'DELETE' }), 'Area removed'); }}><Icon name="trash" className="w-4 h-4" /></button></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {zones.length === 0 && <p className="p-8 text-center text-sm text-ink-3">No delivery areas yet - shoppers cannot check out with you until you add one.</p>}
            </div>
            <form className="panel p-5 grid sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end" onSubmit={async (e) => {
                e.preventDefault();
                const ok = await run(() => apiClient(`/vendors/${vendorId}/delivery-zones`, {
                    method: 'POST',
                    body: {
                        name: draft.name, country: draft.country, state: draft.state || undefined, city: draft.city || undefined,
                        fee: Math.round(Number(draft.fee || 0) * 100), freeAbove: draft.freeAbove ? Math.round(Number(draft.freeAbove) * 100) : undefined,
                    },
                }), 'Delivery area added');
                if (ok) setDraft({ name: '', country: 'US', state: '', city: '', fee: '', freeAbove: '' });
            }}>
                <h2 className="panel-title sm:col-span-3 lg:col-span-6">Add a delivery area</h2>
                <div className="lg:col-span-2"><label className="field-label" htmlFor="z-name">Name</label><input id="z-name" className="input input-sm" placeholder="Bay Area · Oakland" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required /></div>
                <div><label className="field-label" htmlFor="z-country">Country</label><input id="z-country" className="input input-sm" maxLength={2} value={draft.country} onChange={(e) => setDraft({ ...draft, country: e.target.value.toUpperCase() })} required /></div>
                <div><label className="field-label" htmlFor="z-state">State</label><input id="z-state" className="input input-sm" placeholder="CA (all if empty)" value={draft.state} onChange={(e) => setDraft({ ...draft, state: e.target.value })} /></div>
                <div><label className="field-label" htmlFor="z-city">City</label><input id="z-city" className="input input-sm" placeholder="all if empty" value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} /></div>
                <div className="grid grid-cols-2 gap-2">
                    <div><label className="field-label" htmlFor="z-fee">Fee $</label><input id="z-fee" className="input input-sm" inputMode="decimal" value={draft.fee} onChange={(e) => setDraft({ ...draft, fee: e.target.value })} /></div>
                    <div><label className="field-label" htmlFor="z-free">Free over $</label><input id="z-free" className="input input-sm" inputMode="decimal" value={draft.freeAbove} onChange={(e) => setDraft({ ...draft, freeAbove: e.target.value })} /></div>
                </div>
                <div className="sm:col-span-3 lg:col-span-6 flex justify-end"><button className="btn btn-primary btn-sm"><Icon name="plus" className="w-4 h-4" />Add area</button></div>
            </form>
        </div>
    );
}
