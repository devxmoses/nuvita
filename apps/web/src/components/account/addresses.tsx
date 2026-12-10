'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '../icon';
import { AddressForm } from '../checkout/address-form';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { Address } from '@/lib/types';

export function AddressBook({ addresses, next }: { addresses: Address[]; next?: string }) {
    const router = useRouter();
    const toast = useToast();
    const [editing, setEditing] = useState<string | 'new' | null>(addresses.length ? null : 'new');
    const saved = () => {
        setEditing(null);
        toast('Address saved');
        if (next) router.push(next);
        else router.refresh();
    };
    return (
        <div className="mt-6 space-y-4">
            {addresses.map((a) => (
                <div key={a.id} className="panel p-5">
                    {editing === a.id ? <AddressForm initial={a} onSaved={saved} onCancel={() => setEditing(null)} /> : (
                        <div className="flex flex-wrap gap-4 justify-between">
                            <div className="text-sm">
                                <p className="font-semibold">{a.label ?? 'Address'}{a.isDefault && <span className="badge badge-brand ml-2">Default</span>}</p>
                                <p className="mt-1 text-ink-2">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
                                <p className="text-ink-2">{a.city}, {a.state} {a.postalCode} · {a.country}</p>
                                {a.phone && <p className="text-ink-3 mt-1">{a.phone}</p>}
                            </div>
                            <div className="flex gap-2 items-start">
                                {!a.isDefault && <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await apiClient(`/addresses/${a.id}`, { method: 'PATCH', body: { isDefault: true } }); router.refresh(); }}>Make default</button>}
                                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(a.id)}><Icon name="edit" className="w-3.5 h-3.5" />Edit</button>
                                <button type="button" className="btn btn-ghost btn-sm text-danger" aria-label={`Delete ${a.label ?? 'address'}`} onClick={async () => {
                                    if (!confirm('Delete this address? Past orders keep their own copy of it.')) return;
                                    try { await apiClient(`/addresses/${a.id}`, { method: 'DELETE' }); router.refresh(); } catch (e) { toast((e as Error).message, { tone: 'error' }); }
                                }}><Icon name="trash" className="w-3.5 h-3.5" /></button>
                            </div>
                        </div>
                    )}
                </div>
            ))}
            {editing === 'new' ? (
                <div className="panel p-5"><h2 className="font-semibold mb-4">New address</h2><AddressForm onSaved={saved} onCancel={addresses.length ? () => setEditing(null) : undefined} /></div>
            ) : (
                <button type="button" className="btn btn-secondary" onClick={() => setEditing('new')}><Icon name="plus" className="w-4 h-4" />Add an address</button>
            )}
        </div>
    );
}
