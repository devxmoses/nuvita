import { Injectable } from '@nestjs/common';
import { ThrottlerGuard, normalizeIp } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';
import { isIP } from 'net';

export const CLIENT_IP_HEADER = 'x-client-ip';
export const INTERNAL_SECRET_HEADER = 'x-internal-secret';

// Rate limits are counted per client. Out of the box the client is req.ip, which
// is right when browsers call the API directly - but the web app calls through
// its own server, so every request would arrive from that one machine and all
// users would share a single bucket (login's 5/minute would apply site-wide).
//
// The web server therefore forwards the real client IP in a header. A header is
// something anyone can send, so it is believed ONLY when the request also carries
// the shared INTERNAL_API_SECRET. Anything else - a browser, curl, the mobile app -
// is counted by its own connection address, exactly as before.
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
    protected async getTracker(req: Record<string, any>): Promise<string> {
        const forwarded = this.trustedClientIp(req);
        if (forwarded) return normalizeIp(forwarded, this.ipv6SubnetPrefix);

        return super.getTracker(req);
    }

    private trustedClientIp(req: Record<string, any>): string | undefined {
        // unset secret = feature off: never trust the header
        const expected = process.env.INTERNAL_API_SECRET;
        if (!expected) return undefined;

        const supplied = req.headers?.[INTERNAL_SECRET_HEADER];
        if (typeof supplied !== 'string' || !safeEqual(supplied, expected)) return undefined;

        const ip = req.headers?.[CLIENT_IP_HEADER];
        if (typeof ip !== 'string' || isIP(ip) === 0) return undefined;

        return ip;
    }
}

// a plain === stops at the first differing character, so response timing leaks
// how much of a guessed secret was right; timingSafeEqual takes the same time
// regardless. It throws on different lengths, hence the length check first.
function safeEqual(a: string, b: string): boolean {
    const left = Buffer.from(a);
    const right = Buffer.from(b);
    return left.length === right.length && timingSafeEqual(left, right);
}
