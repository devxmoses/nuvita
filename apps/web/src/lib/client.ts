'use client';

// Browser-side calls go to this app's own /api/* (app/api/[...path]/route.ts),
// which adds the token from the httpOnly cookie and forwards to the API.
export class ClientApiError extends Error {
    constructor(public readonly status: number, message: string) {
        super(message);
    }
}

export async function apiClient<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await fetch(`/api${path}`, {
        method: init.method ?? 'GET',
        headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        credentials: 'same-origin',
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : undefined;
    if (!response.ok) {
        const message = Array.isArray(data?.message) ? data.message.join('. ') : (data?.message ?? `Request failed (${response.status})`);
        throw new ClientApiError(response.status, message);
    }
    return data as T;
}

// A full navigation on purpose: after signing in, every server component and
// the cached client data must start again as the signed-in user.
export function toLogin() {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}
