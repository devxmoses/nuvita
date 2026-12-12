import { NextResponse, type NextRequest } from 'next/server';
import {
    ACCESS_COOKIE, REFRESH_COOKIE, accessCookieOptions, clientIpFrom, decodeJwt, refreshCookieOptions, secondsUntil,
} from './lib/cookies';

// Runs before every page, server action and /api call (see the matcher below).
// Two jobs:
//   1. keep the access token fresh: Server Components cannot set cookies, so the
//      refresh has to happen here, before anything renders;
//   2. send signed-out visitors away from pages that need an account.
// Layouts check the session again - this is a fast path, not the only guard.

const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET ?? '';

// refresh a little early, so a token never expires between here and the API
const REFRESH_MARGIN_SECONDS = 30;

const PROTECTED = ['/account', '/checkout', '/vendor', '/admin', '/support'];

async function refresh(request: NextRequest, refreshToken: string) {
    try {
        const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'x-client-ip': clientIpFrom(request.headers),
                ...(INTERNAL_API_SECRET ? { 'x-internal-secret': INTERNAL_API_SECRET } : {}),
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
            cache: 'no-store',
        });
        if (!response.ok) return { ok: false as const, status: response.status };
        const pair = (await response.json()) as { access_token: string; refresh_token: string };
        return { ok: true as const, pair };
    } catch {
        // API unreachable: keep the cookies and try again on the next request
        return { ok: false as const, status: 0 };
    }
}

export async function proxy(request: NextRequest) {
    const access = request.cookies.get(ACCESS_COOKIE)?.value;
    const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
    const claims = decodeJwt(access);
    const fresh = claims && secondsUntil(claims.exp) > REFRESH_MARGIN_SECONDS;

    const set: { name: string; value: string; options: ReturnType<typeof accessCookieOptions> }[] = [];
    let signedIn = Boolean(fresh);

    if (!fresh && refreshToken) {
        const result = await refresh(request, refreshToken);
        if (result.ok) {
            const accessClaims = decodeJwt(result.pair.access_token);
            const refreshClaims = decodeJwt(result.pair.refresh_token);
            set.push(
                { name: ACCESS_COOKIE, value: result.pair.access_token, options: accessCookieOptions(accessClaims ? secondsUntil(accessClaims.exp) : 900) },
                { name: REFRESH_COOKIE, value: result.pair.refresh_token, options: refreshCookieOptions(refreshClaims ? secondsUntil(refreshClaims.exp) : 604800) },
            );
            signedIn = true;
        } else if (result.status === 401) {
            // revoked, expired or reused: the session is over
            set.push(
                { name: ACCESS_COOKIE, value: '', options: accessCookieOptions(0) },
                { name: REFRESH_COOKIE, value: '', options: refreshCookieOptions(0) },
            );
            signedIn = false;
        } else {
            signedIn = Boolean(claims && secondsUntil(claims.exp) > 0);
        }
    }

    const path = request.nextUrl.pathname;
    if (!signedIn && PROTECTED.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) {
        const login = new URL('/login', request.url);
        login.searchParams.set('next', `${path}${request.nextUrl.search}`);
        const redirect = NextResponse.redirect(login);
        for (const cookie of set) redirect.cookies.set(cookie.name, cookie.value, cookie.options);
        return redirect;
    }

    // Updating request.cookies is what makes the new token visible to Server
    // Components and route handlers in THIS request; the response cookies
    // carry it to the browser for the next one.
    for (const cookie of set) {
        if (cookie.value) request.cookies.set(cookie.name, cookie.value);
        else request.cookies.delete(cookie.name);
    }
    const response = NextResponse.next({ request: { headers: request.headers } });
    for (const cookie of set) response.cookies.set(cookie.name, cookie.value, cookie.options);
    return response;
}

export const config = {
    // everything except build assets, images and files with an extension
    matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|txt)$).*)'],
};
