import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import type { Response } from 'express';
import { LoggedRequest, writeHttpLog } from '../http-log';

// Logs responses that succeeded. Failures are logged by CatchEveryFilter, which
// is the only place that knows the status the client was actually given - see the
// comment in http-log.ts.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
    intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
        // websocket frames and queue jobs are not HTTP requests and have no url
        if (context.getType() !== 'http') return next.handle();

        const http = context.switchToHttp();
        const request = http.getRequest<LoggedRequest>();

        return next.handle().pipe(
            tap({
                next: () => writeHttpLog(request, http.getResponse<Response>().statusCode),
            }),
        );
    }
}
