import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { ACCESS_COOKIE, decodeJwt, secondsUntil } from '@/lib/cookies';

// The one place the browser may see a token: the notifications socket connects
// straight to the API (WebSockets cannot ride through a route handler) and must
// put an access token in its handshake. Only the 15-minute access token is
// handed out; the refresh token never leaves its httpOnly cookie.
export async function GET() {
    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    const claims = decodeJwt(token);
    if (!token || !claims || secondsUntil(claims.exp) <= 0) {
        return NextResponse.json({ statusCode: 401, message: 'Signed out' }, { status: 401 });
    }
    return NextResponse.json(
        { token, expiresIn: secondsUntil(claims.exp) },
        { headers: { 'cache-control': 'no-store' } },
    );
}
