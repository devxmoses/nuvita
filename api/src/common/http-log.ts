import { Logger } from '@nestjs/common';
import type { Request } from 'express';

export const HTTP_LOGGER = new Logger('HTTP');

export type LoggedRequest = Request & {
    id?: string;
    startedAt?: number;
    user?: { id: string };
};

// One shape for every request line, written from two places: the interceptor for
// responses that succeeded, and the exception filter for those that did not.
//
// The split is deliberate. An interceptor's error callback runs BEFORE the filter
// maps the exception, so anything it logged would have to guess the status - and
// it guessed wrong, reporting 500 for the Prisma errors the filter turns into 409.
// The filter is the only place that knows what the client was actually told.
export const writeHttpLog = (
    request: LoggedRequest,
    status: number,
    error?: string,
): void => {
    const payload = {
        id: request.id,
        method: request.method,
        // originalUrl keeps the query string; url is already rewritten by Nest
        path: request.originalUrl,
        status,
        ms: request.startedAt ? Date.now() - request.startedAt : undefined,
        // the authenticated user, never the token or the body - request bodies
        // carry passwords and card data and must not reach the logs
        userId: request.user?.id,
        ...(error ? { error } : {}),
    };

    const line = JSON.stringify(payload);
    if (status >= 500) HTTP_LOGGER.error(line);
    else if (status >= 400) HTTP_LOGGER.warn(line);
    else HTTP_LOGGER.log(line);
};
