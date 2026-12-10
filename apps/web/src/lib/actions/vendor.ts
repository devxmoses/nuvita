'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, ApiError } from '../api';
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookieOptions, decodeJwt, refreshCookieOptions, secondsUntil } from '../cookies';
import { VENDOR_COOKIE } from '../vendor';

export interface CreateVendorState {
    error?: string;
}

export async function createVendor(_state: CreateVendorState, form: FormData): Promise<CreateVendorState> {
    const name = String(form.get('name') ?? '').trim();
    if (name.length < 2) return { error: 'Give your storefront a name.' };

    let vendorId: string;
    try {
        const vendor = await api<{ id: string }>('/vendors', {
            method: 'POST',
            body: {
                name,
                tagline: String(form.get('tagline') ?? '').trim() || undefined,
                city: String(form.get('city') ?? '').trim() || undefined,
                description: String(form.get('description') ?? '').trim() || undefined,
            },
        });
        vendorId = vendor.id;
    } catch (error) {
        if (error instanceof ApiError && error.status === 409) return { error: 'A storefront with that name already exists. Try another.' };
        return { error: error instanceof ApiError ? error.message : 'Could not create the storefront.' };
    }

    // the account is a vendor now, but the access token still says it is not:
    // swap the pair for one minted from the current account
    const store = await cookies();
    const refreshToken = store.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
        const pair = await api<{ access_token: string; refresh_token: string }>('/auth/refresh', { method: 'POST', body: { refresh_token: refreshToken }, auth: false }).catch(() => null);
        if (pair) {
            const access = decodeJwt(pair.access_token);
            const refresh = decodeJwt(pair.refresh_token);
            store.set(ACCESS_COOKIE, pair.access_token, accessCookieOptions(access ? secondsUntil(access.exp) : 900));
            store.set(REFRESH_COOKIE, pair.refresh_token, refreshCookieOptions(refresh ? secondsUntil(refresh.exp) : 604800));
        }
    }
    store.set(VENDOR_COOKIE, vendorId, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
    redirect('/vendor');
}

export async function switchVendor(form: FormData) {
    const id = String(form.get('vendorId') ?? '');
    (await cookies()).set(VENDOR_COOKIE, id, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
    redirect('/vendor');
}
