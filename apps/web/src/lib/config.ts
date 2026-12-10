import 'server-only';

// Where the Nest API lives, as seen from this server. Never exposed to the
// browser: the browser only ever talks to this app (see app/api/[...path]).
export const API_URL = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

// Shared with the API. Proves a forwarded client IP came from us, so the API's
// rate limiter counts each visitor instead of this server (ClientIpThrottlerGuard).
export const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET ?? '';
