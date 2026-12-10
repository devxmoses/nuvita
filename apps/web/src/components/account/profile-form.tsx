'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiClient } from '@/lib/client';
import { useToast } from '../providers';
import type { User } from '@/lib/types';

export function ProfileForm({ user }: { user: User }) {
    const router = useRouter();
    const toast = useToast();
    const [name, setName] = useState(user.name);
    const [email, setEmail] = useState(user.email);
    const [busy, setBusy] = useState(false);
    return (
        <form className="mt-6 panel p-5 grid gap-4 max-w-lg" onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
                await apiClient(`/users/${user.id}`, { method: 'PATCH', body: { name, email } });
                toast('Profile updated');
                router.refresh();
            } catch (err) {
                toast((err as Error).message, { tone: 'error' });
            } finally {
                setBusy(false);
            }
        }}>
            <div><label htmlFor="pf-name" className="field-label">Full name</label><input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
            <div><label htmlFor="pf-email" className="field-label">Email</label><input id="pf-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
            <div><button className="btn btn-primary" aria-busy={busy}>Save changes</button></div>
        </form>
    );
}
