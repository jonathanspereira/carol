import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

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
    if (SAFE_METHODS.includes(req.method)) return true;
    const authHeader = req.headers.authorization ?? req.headers.Authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) return true; // not cookie-authenticated
    const cookieToken = req.cookies?.[CSRF_COOKIE];
    const headerToken = req.headers[CSRF_HEADER];
    if (cookieToken && headerToken && cookieToken === headerToken) return true;

    // @Public auth routes that don't rely on existing auth cookies still need CSRF on session-changing
    // endpoints (login/register/refresh). Require token when it exists; allow first-time login w/o it.
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    const path = req.originalUrl ?? '';
    const sessionEndpoint = /\/auth\/(login|register-company|refresh|logout)/.test(path);
    if (isPublic && !sessionEndpoint) return true;
    // login/register: no auth cookie yet; allow when no carol_access/refresh cookie present
    if (isPublic && sessionEndpoint) { if (!req.cookies?.carol_access && !req.cookies?.carol_refresh) return true; }
    throw new ForbiddenException('CSRF token mismatch');
  }
}
