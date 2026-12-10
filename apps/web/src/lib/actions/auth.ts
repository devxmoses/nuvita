'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, ApiError } from '../api';
import { ACCESS_COOKIE, REFRESH_COOKIE, accessCookieOptions, decodeJwt, refreshCookieOptions, secondsUntil } from '../cookies';

export interface AuthState {
    error?: string;
    fields?: { email?: string; name?: string };
}

interface TokenPair {
    access_token: string;
    refresh_token: string;
}

async function storeTokens(pair: TokenPair) {
    const store = await cookies();
    const access = decodeJwt(pair.access_token);
    const refresh = decodeJwt(pair.refresh_token);
    store.set(ACCESS_COOKIE, pair.access_token, accessCookieOptions(access ? secondsUntil(access.exp) : 900));
    store.set(REFRESH_COOKIE, pair.refresh_token, refreshCookieOptions(refresh ? secondsUntil(refresh.exp) : 604800));
}

// Only same-site paths: an attacker-supplied ?next=https://evil.example must not
// turn the login page into an open redirect.
function safeNext(value: FormDataEntryValue | null, fallback = '/') {
    const next = typeof value === 'string' ? value : '';
    return next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

export async function login(_state: AuthState, form: FormData): Promise<AuthState> {
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    if (!email || !password) return { error: 'Enter your email and password.', fields: { email } };

    try {
        await storeTokens(await api<TokenPair>('/auth/login', { method: 'POST', body: { email, password }, auth: false }));
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return { error: 'That email and password do not match an account.', fields: { email } };
        if (error instanceof ApiError && error.status === 429) return { error: 'Too many attempts. Wait a minute and try again.', fields: { email } };
        return { error: 'We could not sign you in right now. Please try again.', fields: { email } };
    }
    redirect(safeNext(form.get('next')));
}

export async function register(_state: AuthState, form: FormData): Promise<AuthState> {
    const name = String(form.get('name') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    if (!name || !email) return { error: 'Enter your name and email.', fields: { name, email } };
    if (password.length < 8) return { error: 'Use a password of at least 8 characters.', fields: { name, email } };

    try {
        await storeTokens(await api<TokenPair>('/auth/register', { method: 'POST', body: { name, email, password }, auth: false }));
    } catch (error) {
        if (error instanceof ApiError && error.status === 409) return { error: 'An account with that email already exists. Sign in instead.', fields: { name, email } };
        if (error instanceof ApiError) return { error: error.message, fields: { name, email } };
        return { error: 'We could not create your account right now. Please try again.', fields: { name, email } };
    }
    redirect(safeNext(form.get('next')));
}

export async function logout() {
    const store = await cookies();
    const refreshToken = store.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
        // revoke it server-side too, so a copied cookie stops working
        await api('/auth/logout', { method: 'POST', body: { refresh_token: refreshToken }, auth: false }).catch(() => undefined);
    }
    store.delete(ACCESS_COOKIE);
    store.delete(REFRESH_COOKIE);
    redirect('/');
}

// After becoming a vendor the old access token still says isVendor:false, so
// the portal swaps the pair for one minted from the current account.
export async function refreshSession(next: string) {
    const store = await cookies();
    const refreshToken = store.get(REFRESH_COOKIE)?.value;
    if (refreshToken) {
        const pair = await api<TokenPair>('/auth/refresh', { method: 'POST', body: { refresh_token: refreshToken }, auth: false }).catch(() => null);
        if (pair) await storeTokens(pair);
    }
    redirect(safeNext(next));
}
