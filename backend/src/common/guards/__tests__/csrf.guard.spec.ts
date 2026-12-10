import { ForbiddenException } from '@nestjs/common';
import { CsrfGuard } from '../csrf.guard';

function ctx(req: Record<string, unknown>) { return { switchToHttp: () => ({ getRequest: () => req }), getHandler: () => undefined, getClass: () => undefined }; }
function reflector(exempt = false) { return { getAllAndOverride: () => exempt }; }

describe('CsrfGuard', () => {
  it('skips safe methods', () => { expect(new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'GET', headers: {} }) as never)).toBe(true); });
  it('skips Bearer-authenticated requests', () => { expect(new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: { authorization: 'Bearer x' } }) as never)).toBe(true); });
  it('accepts matching double-submit cookie + header', () => { expect(new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: { 'x-csrf-token': 'abc' }, cookies: { carol_csrf: 'abc' }, originalUrl: '/api/v1/auth/login' }) as never)).toBe(true); });
  it('rejects login with CSRF cookie present but header missing', () => { expect(() => new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: {}, cookies: { carol_csrf: 'abc' }, originalUrl: '/api/v1/auth/login' }) as never)).toThrow(ForbiddenException); });
  it('rejects mismatch', () => { expect(() => new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: { 'x-csrf-token': 'x' }, cookies: { carol_csrf: 'y' }, originalUrl: '/api/v1/settings' }) as never)).toThrow(ForbiddenException); });
  it('rejects first-time login without CSRF token', () => { expect(() => new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: {}, cookies: {}, originalUrl: '/api/v1/auth/login' }) as never)).toThrow(ForbiddenException); });
  it('stale auth cookie requires CSRF on login', () => { expect(() => new CsrfGuard(reflector() as never).canActivate(ctx({ method: 'POST', headers: {}, cookies: { carol_access: 'x' }, originalUrl: '/api/v1/auth/login' }) as never)).toThrow(ForbiddenException); });
  it('@SkipCsrf routes are exempt', () => { expect(new CsrfGuard(reflector(true) as never).canActivate(ctx({ method: 'POST', headers: {}, cookies: {}, originalUrl: '/api/v1/public/menus/x/orders' }) as never)).toBe(true); });
  it('@Public alone does not imply CSRF-exempt', () => { expect(() => new CsrfGuard(reflector(false) as never).canActivate(ctx({ method: 'POST', headers: {}, cookies: {}, originalUrl: '/api/v1/auth/login' }) as never)).toThrow(ForbiddenException); });
});
