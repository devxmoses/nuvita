import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService } from '@nestjs/throttler';
import {
    CLIENT_IP_HEADER,
    ClientIpThrottlerGuard,
    INTERNAL_SECRET_HEADER,
} from './client-ip-throttler.guard';

const SECRET = 'test-internal-secret';

describe('ClientIpThrottlerGuard', () => {
    let guard: ClientIpThrottlerGuard;
    const originalSecret = process.env.INTERNAL_API_SECRET;

    const tracker = (req: Record<string, any>): Promise<string> =>
        (guard as any).getTracker(req);

    const request = (headers: Record<string, string> = {}, ip = '10.0.0.5') => ({ ip, headers });

    beforeEach(async () => {
        process.env.INTERNAL_API_SECRET = SECRET;
        guard = new ClientIpThrottlerGuard(
            [{ ttl: 60000, limit: 100 }],
            new ThrottlerStorageService(),
            new Reflector(),
        );
        await guard.onModuleInit();
    });

    afterEach(() => {
        if (originalSecret === undefined) delete process.env.INTERNAL_API_SECRET;
        else process.env.INTERNAL_API_SECRET = originalSecret;
    });

    it('counts a direct request by its connection address', async () => {
        await expect(tracker(request())).resolves.toBe('10.0.0.5');
    });

    it('counts a request from the web server by the forwarded client IP', async () => {
        const req = request({ [INTERNAL_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: '203.0.113.9' });
        await expect(tracker(req)).resolves.toBe('203.0.113.9');
    });

    it('gives two users behind the web server separate buckets', async () => {
        const viaWeb = (ip: string) =>
            request({ [INTERNAL_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: ip });

        const [a, b] = await Promise.all([tracker(viaWeb('203.0.113.9')), tracker(viaWeb('198.51.100.7'))]);
        expect(a).not.toBe(b);
    });

    it('ignores a forwarded IP sent without the secret', async () => {
        const req = request({ [CLIENT_IP_HEADER]: '203.0.113.9' });
        await expect(tracker(req)).resolves.toBe('10.0.0.5');
    });

    it('ignores a forwarded IP sent with the wrong secret', async () => {
        const req = request({ [INTERNAL_SECRET_HEADER]: 'guess', [CLIENT_IP_HEADER]: '203.0.113.9' });
        await expect(tracker(req)).resolves.toBe('10.0.0.5');
    });

    it('ignores a wrong secret of the same length', async () => {
        const req = request({
            [INTERNAL_SECRET_HEADER]: 'x'.repeat(SECRET.length),
            [CLIENT_IP_HEADER]: '203.0.113.9',
        });
        await expect(tracker(req)).resolves.toBe('10.0.0.5');
    });

    it('trusts nothing when INTERNAL_API_SECRET is unset', async () => {
        delete process.env.INTERNAL_API_SECRET;
        const req = request({ [INTERNAL_SECRET_HEADER]: '', [CLIENT_IP_HEADER]: '203.0.113.9' });
        await expect(tracker(req)).resolves.toBe('10.0.0.5');
    });

    it('falls back to the connection address when the forwarded value is not an IP', async () => {
        const req = request({ [INTERNAL_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: 'not-an-ip' });
        await expect(tracker(req)).resolves.toBe('10.0.0.5');
    });

    it('groups a forwarded IPv6 address by its /64 subnet, like the default tracker', async () => {
        const viaWeb = (ip: string) =>
            request({ [INTERNAL_SECRET_HEADER]: SECRET, [CLIENT_IP_HEADER]: ip });

        const a = await tracker(viaWeb('2001:db8:1:2::1'));
        const b = await tracker(viaWeb('2001:db8:1:2:ffff::9'));
        expect(a).toBe(b);
    });
});
