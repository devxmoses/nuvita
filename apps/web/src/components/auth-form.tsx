'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Icon } from './icon';
import { login, register, type AuthState } from '@/lib/actions/auth';

const DEMO = [
    { email: 'jordan@nuvita.test', role: 'Customer' },
    { email: 'ridgeway@nuvita.test', role: 'Vendor' },
    { email: 'admin@nuvita.test', role: 'Admin' },
];

export function AuthForm({ mode, next, showDemo }: { mode: 'login' | 'register'; next?: string; showDemo: boolean }) {
    const [state, action, pending] = useActionState<AuthState, FormData>(mode === 'login' ? login : register, {});
    return (
        <>
            <h1 className="font-display text-3xl">{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
            <p className="mt-2 text-sm text-ink-3">
                {mode === 'login' ? <>New to Nuvita? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-brand font-medium hover:underline">Create an account</Link></>
                    : <>Already have one? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="text-brand font-medium hover:underline">Sign in</Link></>}
            </p>
            <form action={action} className="mt-8 space-y-4" noValidate>
                <input type="hidden" name="next" value={next ?? ''} />
                {state.error && (
                    <div role="alert" className="flex gap-2 p-3 rounded-md bg-danger-50 text-sm text-danger"><Icon name="alert" className="w-4 h-4 flex-none mt-0.5" />{state.error}</div>
                )}
                {mode === 'register' && (
                    <div>
                        <label htmlFor="name" className="field-label">Full name</label>
                        <input id="name" name="name" className="input" autoComplete="name" defaultValue={state.fields?.name} required />
                    </div>
                )}
                <div>
                    <label htmlFor="email" className="field-label">Email</label>
                    <input id="email" name="email" type="email" className="input" autoComplete="email" defaultValue={state.fields?.email} required />
                </div>
                <div>
                    <label htmlFor="password" className="field-label">Password</label>
                    <input id="password" name="password" type="password" className="input" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} required />
                    {mode === 'register' && <p className="field-hint">At least 8 characters.</p>}
                </div>
                <button type="submit" className="btn btn-primary btn-lg w-full" aria-busy={pending}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
            </form>
            {showDemo && mode === 'login' && (
                <div className="mt-8 panel p-4">
                    <p className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Demo accounts · password nuvita-demo</p>
                    <ul className="mt-2 space-y-1 text-sm">
                        {DEMO.map((d) => <li key={d.email} className="flex justify-between gap-3"><span className="font-mono text-xs">{d.email}</span><span className="text-ink-3">{d.role}</span></li>)}
                    </ul>
                </div>
            )}
        </>
    );
}
