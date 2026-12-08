import { SetMetadata } from '@nestjs/common';

export const CSRF_EXEMPT_KEY = 'csrfExempt';
/** Skip CSRF checks for a route. Use ONLY for truly public, unauthenticated endpoints that cannot rely on a CSRF token. Never disable CSRF globally. */
export const SkipCsrf = () => SetMetadata(CSRF_EXEMPT_KEY, true);
