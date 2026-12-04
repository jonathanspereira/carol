import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common'; import { Request, Response } from 'express';
@Catch() export class HttpExceptionFilter implements ExceptionFilter { private readonly logger = new Logger('ExceptionFilter');
  catch(exception: unknown, host: ArgumentsHost): void { const ctx = host.switchToHttp(); const res = ctx.getResponse<Response>(); const req = ctx.getRequest<Request>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR; let message: string | string[] = 'Internal server error'; let error = 'InternalServerError';
    if (exception instanceof HttpException) { status = exception.getStatus(); const r = exception.getResponse(); if (typeof r === 'string') message = r; else if (typeof r === 'object' && r) { const o = r as Record<string, unknown>; message = (o.message as string | string[]) ?? exception.message; error = (o.error as string) ?? exception.name; } error = error || exception.name; }
    else if (exception instanceof Error) { message = exception.message; error = exception.name; }
    if (status >= 500) { this.logger.error(`${req.method} ${req.url} ${status}`, exception instanceof Error ? exception.stack : undefined); message = 'Internal server error'; error = 'InternalServerError'; }
    res.status(status).json({ statusCode: status, message, error, path: req.url, timestamp: new Date().toISOString() }); } }
