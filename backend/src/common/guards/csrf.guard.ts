import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { CSRF_EXEMPT_KEY } from '../decorators/csrf.decorator';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];
const CSRF_HEADER = 'x-csrf-token';
const CSRF_COOKIE = 'carol_csrf';

/**
 * CSRF protection for cookie-based auth. Double-submit token.
 * Skips safe methods, Bearer-token requests, and @Public routes that don't read auth cookies.
 * Cross-site forms cannot read the `carol_csrf` cookie to echo it back as X-CSRF-Token.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ method: string; headers: Record<string, string | undefined>; cookies?: Record<string, string>; originalUrl?: string }>();
    const logger = new Logger('CsrfGuard');
    if (SAFE_METHODS.includes(req.method)) return true;
    // explicit per-route exemption for truly public endpoints (never global disable); @Public does NOT imply CSRF-exempt
    const exempt = this.reflector.getAllAndOverride<boolean>(CSRF_EXEMPT_KEY, [context.getHandler(), context.getClass()]);
    if (exempt) return true;
    const authHeader = req.headers.authorization ?? req.headers.Authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) return true; // not cookie-authenticated
    const cookieToken = req.cookies?.[CSRF_COOKIE];
    const headerToken = req.headers[CSRF_HEADER];
    if (cookieToken && headerToken && cookieToken === headerToken) return true;

    // All unsafe, non-Bearer requests require CSRF (incl. @Public login/register/refresh/logout/forgot/reset).
    const path = req.originalUrl ?? '';
    const reason = !cookieToken ? 'CSRF_COOKIE_MISSING' : !headerToken ? 'CSRF_HEADER_MISSING' : cookieToken !== headerToken ? 'CSRF_MISMATCH' : 'CSRF_REJECTED';
    logger.warn(`CSRF rejected ${req.method} ${path} reason=${reason} origin=${req.headers.origin ?? '-'}`);
    throw new ForbiddenException('CSRF token mismatch');
  }
}
