import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ACCESS_COOKIE, REFRESH_COOKIE, decodeJwt, secondsUntil } from './cookies';

export interface Session {
    userId: string;
    email: string;
    isAdmin: boolean;
    isVendor: boolean;
    isSupport: boolean;
}

// The signed-in user as far as the UI is concerned, read from the access token
// that proxy.ts keeps fresh. Null when signed out.
export async function getSession(): Promise<Session | null> {
    const store = await cookies();
    const claims = decodeJwt(store.get(ACCESS_COOKIE)?.value);
    if (!claims || secondsUntil(claims.exp) <= 0) return null;
    return { userId: claims.sub, email: claims.email ?? '', isAdmin: !!claims.isAdmin, isVendor: !!claims.isVendor, isSupport: !!claims.isSupport };
}

export async function hasRefreshToken() {
    return Boolean((await cookies()).get(REFRESH_COOKIE)?.value);
}

// For pages that need a signed-in user. Layouts call this too, as well as
// proxy.ts: a proxy matcher can drift, so every protected area checks again.
export async function requireSession(next: string): Promise<Session> {
    const session = await getSession();
    if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
    return session;
}
