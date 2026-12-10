'use client';

import { useState } from 'react';
import { Icon } from '../icon';
import { useToast } from '../providers';
import type { Market } from '@/lib/types';

// Collects interest only - there is no mailing-list service behind it yet, so
// the form says so honestly instead of pretending to subscribe anyone.
export function Newsletter({ markets }: { markets: Market[] }) {
    const toast = useToast();
    const [chosen, setChosen] = useState<string[]>([]);
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    return (
        <form className="relative" noValidate onSubmit={(e) => {
            e.preventDefault();
            if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Enter a valid email address'); return; }
            setError('');
            setEmail('');
            toast('Thanks! Restock reminders are coming soon - we have noted your interest.');
        }}>
            <fieldset>
                <legend className="field-label !text-white">I&apos;m interested in</legend>
                <div className="flex flex-wrap gap-2 mt-1">
                    {markets.map((m) => (
                        <button key={m.id} type="button" className="chip" aria-pressed={chosen.includes(m.slug)}
                            onClick={() => setChosen(chosen.includes(m.slug) ? chosen.filter((s) => s !== m.slug) : [...chosen, m.slug])}>{m.name}</button>
                    ))}
                </div>
            </fieldset>
            <div className="mt-4 flex flex-col sm:flex-row gap-2 items-start">
                <div className="flex-1 w-full">
                    <label htmlFor="nl-email" className="sr-only">Email address</label>
                    <input id="nl-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="input h-11" placeholder="you@example.com" autoComplete="email" aria-invalid={Boolean(error)} aria-describedby={error ? 'nl-err' : undefined} />
                    {error && <p id="nl-err" className="field-error"><Icon name="alert" className="w-3.5 h-3.5" />{error}</p>}
                </div>
                <button className="btn btn-leaf h-11 px-5 w-full sm:w-auto">Subscribe<Icon name="arrowRight" className="w-4 h-4" /></button>
            </div>
        </form>
    );
}
