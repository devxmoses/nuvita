'use client';

// Browser-side calls go to this app's own /api/* (app/api/[...path]/route.ts),
// which adds the token from the httpOnly cookie and forwards to the API.
export class ClientApiError extends Error {
    constructor(public readonly status: number, message: string, public readonly requestId?: string) {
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
        const requestId: string | undefined = data?.requestId;
        // a server fault gets a generic sentence plus the reference support needs;
        // a 4xx keeps the API's own message, which is written for the customer
        const message = response.status >= 500
            ? `Something went wrong on our side.${requestId ? ` Support reference: ${requestId.slice(0, 8)}` : ''}`
            : Array.isArray(data?.message) ? data.message.join('. ') : (data?.message ?? `Request failed (${response.status})`);
        throw new ClientApiError(response.status, message, requestId);
    }
    return data as T;
}

// A full navigation on purpose: after signing in, every server component and
// the cached client data must start again as the signed-in user.
export function toLogin() {
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.assign(`/login?next=${encodeURIComponent(next)}`);
}
