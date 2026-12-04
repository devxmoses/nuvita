import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export const REQUEST_ID_HEADER = 'x-request-id';

// One id per request, echoed back on the response. When a buyer reports a failed
// checkout the id in their response headers is enough to find every log line for
// that request, including the ones from the queue jobs it spawned.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
    use(req: Request, res: Response, next: NextFunction) {
        // trust an upstream id if there is one, so a trace spans the proxy and the
        // frontend rather than restarting at this process
        const incoming = req.headers[REQUEST_ID_HEADER];
        const id = (Array.isArray(incoming) ? incoming[0] : incoming) || randomUUID();

        (req as Request & { id: string; startedAt: number }).id = id;
        // stamped here, not in the interceptor, so the exception filter can report
        // a duration for requests that failed as well as those that succeeded
        (req as Request & { id: string; startedAt: number }).startedAt = Date.now();
        res.setHeader(REQUEST_ID_HEADER, id);
        next();
    }
}
