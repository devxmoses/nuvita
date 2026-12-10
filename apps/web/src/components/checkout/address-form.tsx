'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/client';
import type { Address } from '@/lib/types';

const EMPTY = { label: '', line1: '', line2: '', city: '', state: '', postalCode: '', phone: '', country: 'US' };

export function AddressForm({ initial, onSaved, onCancel }: { initial?: Address; onSaved: (address: Address) => void; onCancel?: () => void }) {
    const [values, setValues] = useState({ ...EMPTY, ...Object.fromEntries(Object.entries(initial ?? {}).map(([k, v]) => [k, v ?? ''])) });
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const field = (key: keyof typeof EMPTY, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <div>
            <label htmlFor={`addr-${key}`} className="field-label">{label}</label>
            <input id={`addr-${key}`} className="input" value={String(values[key] ?? '')} onChange={(e) => setValues({ ...values, [key]: e.target.value })} {...props} />
        </div>
    );
    return (
        <form className="grid sm:grid-cols-2 gap-4" onSubmit={async (e) => {
            e.preventDefault();
            setSaving(true);
            setError('');
            const body = { label: values.label || undefined, line1: values.line1, line2: values.line2 || undefined, city: values.city, state: values.state, postalCode: values.postalCode || undefined, phone: values.phone || undefined, country: values.country || 'US' };
            try {
                const saved = initial
                    ? await apiClient<Address>(`/addresses/${initial.id}`, { method: 'PATCH', body })
                    : await apiClient<Address>('/addresses', { method: 'POST', body });
                onSaved(saved);
            } catch (err) {
                setError((err as Error).message);
            } finally {
                setSaving(false);
            }
        }}>
            {error && <p role="alert" className="sm:col-span-2 text-sm text-danger">{error}</p>}
            {field('label', 'Label (optional)', { placeholder: 'Home, Ranch, Office' })}
            {field('phone', 'Phone (for the driver)', { autoComplete: 'tel', type: 'tel' })}
            <div className="sm:col-span-2">{field('line1', 'Street address', { required: true, autoComplete: 'address-line1' })}</div>
            <div className="sm:col-span-2">{field('line2', 'Apartment, unit, gate code (optional)', { autoComplete: 'address-line2' })}</div>
            {field('city', 'City', { required: true, autoComplete: 'address-level2' })}
            {field('state', 'State', { required: true, autoComplete: 'address-level1', placeholder: 'CA' })}
            {field('postalCode', 'ZIP code', { autoComplete: 'postal-code' })}
            {field('country', 'Country code', { maxLength: 2 })}
            <div className="sm:col-span-2 flex gap-2 justify-end">
                {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>}
                <button className="btn btn-primary" aria-busy={saving}>Save address</button>
            </div>
        </form>
    );
}
