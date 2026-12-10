import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL, INTERNAL_API_SECRET } from '@/lib/config';
import { ACCESS_COOKIE, clientIpFrom } from '@/lib/cookies';

// The backend-for-frontend forwarder. Client Components call /api/<path> on this
// origin; this handler attaches the access token from the httpOnly cookie and
// forwards to the Nest API at /api/v1/<path>. The browser never holds a token
// and never makes a cross-origin call, so the API needs no CORS for REST.
//
// It holds no business logic: status codes and bodies pass through unchanged.

async function forward(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
    // Cookies ride along on every same-site request, so a state-changing call
    // must prove it came from our own pages: browsers always send Origin on
    // cross-origin POST/PATCH/DELETE, and it must match this host.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        const origin = request.headers.get('origin');
        if (origin && new URL(origin).host !== request.headers.get('host')) {
            return NextResponse.json({ statusCode: 403, message: 'Cross-site request refused' }, { status: 403 });
        }
    }

    const { path } = await params;
    const token = (await cookies()).get(ACCESS_COOKIE)?.value;
    const target = `${API_URL}/api/v1/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`;

    const headers: Record<string, string> = {
        'x-client-ip': clientIpFrom(request.headers),
        ...(INTERNAL_API_SECRET ? { 'x-internal-secret': INTERNAL_API_SECRET } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
    };
    const contentType = request.headers.get('content-type');
    if (contentType) headers['content-type'] = contentType;

    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.text();

    let upstream: Response;
    try {
        upstream = await fetch(target, { method: request.method, headers, body: body || undefined, cache: 'no-store' });
    } catch {
        return NextResponse.json({ statusCode: 502, message: 'The marketplace API is unreachable' }, { status: 502 });
    }

    return new NextResponse(upstream.body, {
        status: upstream.status,
        headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' },
    });
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
