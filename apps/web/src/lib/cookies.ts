// Cookie names and options, shared by proxy.ts, route handlers and server actions.
// Both tokens are httpOnly: no script in the browser can read them, so an XSS bug
// cannot walk away with a session. SameSite=Lax keeps them off cross-site POSTs.
export const ACCESS_COOKIE = 'nv_at';
export const REFRESH_COOKIE = 'nv_rt';

const secure = process.env.NODE_ENV === 'production';

export function accessCookieOptions(maxAgeSeconds: number) {
    return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: Math.max(maxAgeSeconds, 0) };
}

export function refreshCookieOptions(maxAgeSeconds: number) {
    return { httpOnly: true, secure, sameSite: 'lax' as const, path: '/', maxAge: Math.max(maxAgeSeconds, 0) };
}

export interface TokenClaims {
    sub: string;
    email?: string;
    isAdmin?: boolean;
    isVendor?: boolean;
    isSupport?: boolean;
    exp: number;
}

// Reads a JWT's payload WITHOUT verifying it. That is fine here and only here:
// the result decides what UI to show and when to refresh, never what anyone is
// allowed to do - the API verifies the signature on every request it serves.
export function decodeJwt(token: string | undefined): TokenClaims | null {
    if (!token) return null;
    const part = token.split('.')[1];
    if (!part) return null;
    try {
        const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
        const claims = JSON.parse(json) as TokenClaims;
        return typeof claims.exp === 'number' && typeof claims.sub === 'string' ? claims : null;
    } catch {
        return null;
    }
}

export function secondsUntil(exp: number) {
    return Math.floor(exp - Date.now() / 1000);
}

// The visitor's IP as the platform reports it. On Vercel and most proxies the
// first X-Forwarded-For entry is the client.
export function clientIpFrom(headers: Headers): string {
    const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || headers.get('x-real-ip') || '127.0.0.1';
}
