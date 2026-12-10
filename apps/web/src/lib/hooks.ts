'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { apiClient, ClientApiError, toLogin } from './client';
import type { Cart } from './types';
import { useSession, useToast } from '@/components/providers';

// ------------------------------------------------------------------ cart
// The cart lives on the server (Cart table), so it follows the account across
// devices. The client keeps a cached copy under one query key.
export function useCart() {
    const session = useSession();
    return useQuery({
        queryKey: ['cart'],
        queryFn: () => apiClient<Cart>('/cart'),
        enabled: Boolean(session),
    });
}

export function useCartCount() {
    const { data } = useCart();
    return data?.items.reduce((n, item) => n + item.quantity, 0) ?? 0;
}

export function useAddToCart() {
    const queryClient = useQueryClient();
    const session = useSession();
    const toast = useToast();
    return useMutation({
        mutationFn: async (line: { productId: string; variantId?: string | null; quantity?: number; name?: string }) => {
            if (!session) {
                toLogin();
                throw new ClientApiError(401, 'Sign in to add to your cart');
            }
            return apiClient('/cart/items', {
                method: 'POST',
                body: { productId: line.productId, variantId: line.variantId ?? undefined, quantity: line.quantity ?? 1 },
            });
        },
        onSuccess: (_data, line) => {
            queryClient.invalidateQueries({ queryKey: ['cart'] });
            toast(line.name ? `Added ${line.name}` : 'Added to cart', { action: { label: 'View cart', href: '/cart' } });
        },
        onError: (error) => {
            if (error instanceof ClientApiError && error.status === 401) return;
            toast(error.message, { tone: 'error' });
        },
    });
}

export function useUpdateCartLine() {
    const queryClient = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
            quantity > 0
                ? apiClient(`/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } })
                : apiClient(`/cart/items/${itemId}`, { method: 'DELETE' }),
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['cart'] });
            queryClient.invalidateQueries({ queryKey: ['quote'] });
        },
        onError: (error) => toast(error.message, { tone: 'error' }),
    });
}

// ------------------------------------------------------------------ local lists
// Wishlist and recently viewed are per-device conveniences, kept in
// localStorage like the prototype; nothing about them needs the server.
function readList(key: string): string[] {
    try {
        const value = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
    } catch {
        return [];
    }
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
    listeners.add(fn);
    window.addEventListener('storage', fn);
    return () => {
        listeners.delete(fn);
        window.removeEventListener('storage', fn);
    };
};
const snapshots = new Map<string, { raw: string | null; value: string[] }>();
function snapshot(key: string) {
    let raw: string | null = null;
    try { raw = localStorage.getItem(key); } catch { /* blocked storage */ }
    const cached = snapshots.get(key);
    if (cached && cached.raw === raw) return cached.value;
    const value = readList(key);
    snapshots.set(key, { raw, value });
    return value;
}
const EMPTY: string[] = [];

export function useStoredList(key: string, max = 50) {
    const list = useSyncExternalStore(subscribe, () => snapshot(key), () => EMPTY);
    const write = useCallback((next: string[]) => {
        try { localStorage.setItem(key, JSON.stringify(next.slice(0, max))); } catch { /* blocked storage */ }
        emit();
    }, [key, max]);
    return [list, write] as const;
}

export function useWishlist() {
    const [ids, write] = useStoredList('nv.wishlist', 100);
    const toggle = useCallback((id: string) => {
        const has = ids.includes(id);
        write(has ? ids.filter((x) => x !== id) : [id, ...ids]);
        return !has;
    }, [ids, write]);
    return { ids, has: (id: string) => ids.includes(id), toggle };
}

export function useRecentlyViewed(currentId?: string) {
    const [ids, write] = useStoredList('nv.recent', 16);
    useEffect(() => {
        if (!currentId) return;
        const existing = readList('nv.recent');
        if (existing[0] === currentId) return;
        write([currentId, ...existing.filter((x) => x !== currentId)]);
    }, [currentId, write]);
    return { ids, clear: () => write([]) };
}

// false during server render and hydration, true afterwards: for UI that reads
// localStorage, which the server cannot see
const noop = () => () => {};
export function useMounted() {
    return useSyncExternalStore(noop, () => true, () => false);
}
