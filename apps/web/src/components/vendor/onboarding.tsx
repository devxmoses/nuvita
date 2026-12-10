'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Icon } from '../icon';
import { LogoMark } from '../shell/logo';
import { createVendor, type CreateVendorState } from '@/lib/actions/vendor';

export function VendorOnboarding() {
    const [state, action, pending] = useActionState<CreateVendorState, FormData>(createVendor, {});
    return (
        <div className="min-h-screen grid lg:grid-cols-2">
            <div className="hidden lg:flex flex-col justify-end p-12 bg-brand-900 text-white relative overflow-hidden">
                <img src="https://images.unsplash.com/photo-1570042225831-d98fa7577f1e?w=1400&q=70&auto=format&fit=crop" alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" />
                <div className="relative">
                    <p className="font-display text-4xl leading-tight max-w-md">Sell to households, pet owners and farms - in one marketplace.</p>
                    <ul className="mt-6 space-y-3 text-white/85">
                        {['Your own storefront and delivery areas', 'Orders arrive split per vendor; you ship your part', 'Paid out to your bank after delivery, via Stripe'].map((t) => (
                            <li key={t} className="flex gap-2"><Icon name="check" className="w-5 h-5 text-[#8fd1a9]" />{t}</li>
                        ))}
                    </ul>
                </div>
            </div>
            <div className="flex flex-col px-6 py-8 sm:px-12">
                <Link href="/" className="flex items-center gap-2"><LogoMark /><span className="font-display text-[22px] font-semibold">Nuvita</span></Link>
                <main id="main" className="flex-1 grid place-items-center py-10">
                    <form action={action} className="w-full max-w-md space-y-4">
                        <h1 className="font-display text-3xl">Open your storefront</h1>
                        <p className="text-sm text-ink-3">New storefronts are reviewed by our team before they go live. You can add products and delivery areas while you wait.</p>
                        {state.error && <p role="alert" className="p-3 rounded-md bg-danger-50 text-sm text-danger">{state.error}</p>}
                        <div><label htmlFor="v-name" className="field-label">Business name</label><input id="v-name" name="name" className="input" required minLength={2} /></div>
                        <div><label htmlFor="v-tag" className="field-label">One-line description</label><input id="v-tag" name="tagline" className="input" maxLength={140} placeholder="Feed mill direct: rations, minerals and poultry supplies." /></div>
                        <div><label htmlFor="v-city" className="field-label">City</label><input id="v-city" name="city" className="input" placeholder="Fresno, CA" /></div>
                        <div><label htmlFor="v-desc" className="field-label">About your business</label><textarea id="v-desc" name="description" className="textarea" /></div>
                        <button className="btn btn-primary btn-lg w-full" aria-busy={pending}>Create storefront</button>
                    </form>
                </main>
            </div>
        </div>
    );
}
