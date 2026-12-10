import 'server-only';
import { cookies, headers } from 'next/headers';
import { API_URL, INTERNAL_API_SECRET } from './config';
import { ACCESS_COOKIE, clientIpFrom } from './cookies';

export class ApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
        public readonly body?: unknown,
    ) {
        super(message);
    }
}

// Nest's error body is { statusCode, message } where message is a string or, for
// validation errors, a list. One readable sentence for the UI either way.
export function errorMessage(body: unknown, fallback: string): string {
    if (body && typeof body === 'object' && 'message' in body) {
        const message = (body as { message: unknown }).message;
        if (Array.isArray(message)) return message.join('. ');
        if (typeof message === 'string') return message;
    }
    return fallback;
}

interface ApiOptions {
    method?: string;
    body?: unknown;
    // public catalogue reads can be shared between visitors for a few seconds;
    // anything authenticated is never cached
    revalidate?: number;
    auth?: boolean;
}

// Server-side call to the Nest API: from Server Components, Server Actions and
// route handlers. Adds the access token from the cookie and the visitor's IP.
export async function api<T>(path: string, { method = 'GET', body, revalidate, auth = true }: ApiOptions = {}): Promise<T> {
    const requestHeaders = await headers();
    const token = auth ? (await cookies()).get(ACCESS_COOKIE)?.value : undefined;

    const response = await fetchWithRetry(method, `${API_URL}/api/v1${path}`, {
        method,
        headers: {
            ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
            ...(token ? { authorization: `Bearer ${token}` } : {}),
            'x-client-ip': clientIpFrom(requestHeaders),
            ...(INTERNAL_API_SECRET ? { 'x-internal-secret': INTERNAL_API_SECRET } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        ...(revalidate !== undefined && !token ? { next: { revalidate } } : { cache: 'no-store' as const }),
    });

    const text = await response.text();
    const data = text ? safeJson(text) : undefined;
    if (!response.ok) {
        throw new ApiError(response.status, errorMessage(data, `Request failed (${response.status})`), data);
    }
    return data as T;
}

// Catalogue reads: no token, briefly cached and shared between visitors.
export function publicApi<T>(path: string, revalidate = 30) {
    return api<T>(path, { auth: false, revalidate });
}

// A read that fails on the way (network blip, a database connection dropped
// mid-request) is retried once before the page shows an error; writes are never
// retried, because repeating one could apply it twice.
async function fetchWithRetry(method: string, url: string, init: RequestInit): Promise<Response> {
    const retryable = method === 'GET';
    try {
        const response = await fetch(url, init);
        if (!retryable || response.status < 500) return response;
    } catch (error) {
        if (!retryable) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
    return fetch(url, init);
}

function safeJson(text: string) {
    try {
        return JSON.parse(text);
    } catch {
        return text;
    }
}

// Turns an object into a query string, repeating keys for arrays:
// { attrs: ['diet:Organic', 'diet:Vegan'] } -> attrs=diet%3AOrganic&attrs=diet%3AVegan
export function toQuery(params: Record<string, string | number | boolean | string[] | undefined | null>) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null || value === '') continue;
        for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item));
    }
    const text = query.toString();
    return text ? `?${text}` : '';
}
