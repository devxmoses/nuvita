// Error tracking. Imported first in main.ts so Sentry can instrument modules
// before they load. Without SENTRY_DSN nothing is initialised and every Sentry
// call in the app is a no-op, so local development and tests send nothing.
import 'dotenv/config';
import * as Sentry from '@sentry/nestjs';

if (process.env.SENTRY_DSN) {
    Sentry.init({
        dsn: process.env.SENTRY_DSN,
        environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
        release: process.env.SENTRY_RELEASE,
        // performance tracing is opt-in: it costs quota on every request
        tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0),
        // personal data (IPs, cookies, request bodies) is off by default in this SDK
        // version, and stays off: bodies can hold passwords and addresses
    });
}
