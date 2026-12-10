import { isSocketOriginAllowed } from './notifications.gateway';

describe('isSocketOriginAllowed', () => {
    const original = { origin: process.env.WEB_ORIGIN, env: process.env.NODE_ENV };

    afterEach(() => {
        if (original.origin === undefined) delete process.env.WEB_ORIGIN;
        else process.env.WEB_ORIGIN = original.origin;
        process.env.NODE_ENV = original.env;
    });

    it('allows a client that sends no Origin (mobile app, server, tests)', () => {
        process.env.WEB_ORIGIN = 'https://nuvita.com';
        expect(isSocketOriginAllowed(undefined)).toBe(true);
    });

    it('allows a listed origin and refuses any other', () => {
        process.env.WEB_ORIGIN = 'https://nuvita.com, https://www.nuvita.com/';
        expect(isSocketOriginAllowed('https://nuvita.com')).toBe(true);
        expect(isSocketOriginAllowed('https://www.nuvita.com')).toBe(true);
        expect(isSocketOriginAllowed('https://evil.example')).toBe(false);
    });

    it('allows any origin in development when WEB_ORIGIN is unset', () => {
        delete process.env.WEB_ORIGIN;
        process.env.NODE_ENV = 'development';
        expect(isSocketOriginAllowed('http://localhost:5173')).toBe(true);
    });

    it('fails closed in production when WEB_ORIGIN is unset', () => {
        delete process.env.WEB_ORIGIN;
        process.env.NODE_ENV = 'production';
        expect(isSocketOriginAllowed('https://nuvita.com')).toBe(false);
    });
});
