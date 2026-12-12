import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus,} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '../../../generated/prisma/client';
import { HTTP_LOGGER, LoggedRequest, writeHttpLog } from '../http-log';
import * as Sentry from '@sentry/nestjs';

@Catch()
export class CatchEveryFilter implements ExceptionFilter {
    constructor(private readonly httpAdapterHost: HttpAdapterHost) {}
    catch(exception: unknown, host: ArgumentsHost): void {
        const { httpAdapter } = this.httpAdapterHost;
        const ctx = host.switchToHttp();
        let httpStatus: HttpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
        let message : string | object = 'Internal server error';

        if(exception instanceof HttpException){
            httpStatus = exception.getStatus();
            const response = exception.getResponse();
            message = typeof response === 'object' && response !== null && 'message' in response 
             ? (response as {message: string | object }).message
              : exception.message;

        }
        else if(exception instanceof Prisma.PrismaClientKnownRequestError){
            switch(exception.code){
                case 'P2002':{
                    const fields = (exception.meta as any)?.driverAdapterError?.cause?.constraint?.fields;
                    httpStatus = HttpStatus.CONFLICT;
                    message = `Unique constraint failed on the fields: ${Array.isArray(fields) ? fields.join(',') : 'unknown field'}`;
                    break;
                }
                case 'P2025':
                    httpStatus = HttpStatus.NOT_FOUND;
                    message = `${(exception.meta as any)?.modelName ?? 'Record'} not found`;
                    break;
                case 'P2003':{
                    const constraintName= (exception.meta as any)?.driverAdapterError?.cause?.constraint?.index;
                    httpStatus = HttpStatus.BAD_REQUEST;
                    message = `Foreign key constraint failed on the field: ${constraintName ??  'unknown field'}`;
                    break;
                }
                default:{
                    httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
                    // the code (and the driver's own reason, when Prisma wraps one)
                    // is what tells a connection drop from a bad query
                    const cause = (exception.meta as any)?.driverAdapterError?.cause;
                    message = `Database error ${exception.code}${cause ? ` (${cause.kind ?? ''} ${cause.originalMessage ?? cause.message ?? ''})` : ''}: ${exception.message}`;
                }
            }
        }
        else{
            console.error('Unexpected error:', exception);
            HTTP_LOGGER.error('Unexpected error', exception as Error);

        }    

        // 4xx is the client's mistake and expected; only server faults are
        // worth an alert. A no-op unless SENTRY_DSN initialised Sentry.
        if(httpStatus >= 500){
            const request = ctx.getRequest<{ id?: string; headers?: Record<string, unknown>; user?: { id?: string } }>();
            Sentry.withScope((scope)=>{
                const requestId = request?.id ?? request?.headers?.['x-request-id'];
                if(requestId) scope.setTag('request_id', String(requestId));
                if(request?.user?.id) scope.setUser({ id: request.user.id });
                Sentry.captureException(exception);
            });
        }

        // The request id goes back to the client, so a customer can quote it to
        // support and the agent can find the exact log line for their failure.
        const failedRequest = ctx.getRequest<{ id?: string; headers?: Record<string, unknown> }>();
        const requestId = failedRequest?.id ?? (failedRequest?.headers?.['x-request-id'] as string | undefined);

        const responseBody = {
            statusCode: httpStatus,
            timestamp: new Date().toISOString(),
            path: httpAdapter.getRequestUrl(ctx.getRequest()),
            message,
            ...(requestId ? { requestId } : {}),
        }

        httpAdapter.reply(ctx.getResponse(),responseBody, httpStatus);
        writeHttpLog(
            ctx.getRequest<LoggedRequest>(),
            httpStatus,
            exception instanceof Error ? exception.message : String(exception),
       );

    }
}