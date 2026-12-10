import 'server-only';
import { cache } from 'react';
import { api, ApiError, publicApi } from './api';
import { getSession } from './session';
import type { Address, Market, User } from './types';

// Request-scoped memoisation (React cache): the header, the page and the footer
// can all ask for the markets or the current user and the API is called once.

export const getMarkets = cache(async (): Promise<Market[]> => {
    try {
        return await publicApi<Market[]>('/markets', 300);
    } catch {
        // the header must still render if the API is down; pages show their own error
        return [];
    }
});

export const getCurrentUser = cache(async (): Promise<User | null> => {
    const session = await getSession();
    if (!session) return null;
    try {
        return await api<User>('/users/me');
    } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
    }
});

export const getAddresses = cache(async (): Promise<Address[]> => {
    if (!(await getSession())) return [];
    return api<Address[]>('/addresses').catch(() => []);
});

export async function getDefaultAddress() {
    const addresses = await getAddresses();
    return addresses.find((a) => a.isDefault) ?? addresses[0] ?? null;
}

// The socket connects straight to the API from the browser, so its URL is public
export const SOCKET_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
