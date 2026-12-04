import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from '../interfaces/auth-user.interface';

export const CurrentUser = createParamDecorator((data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  const user = request.user;
  if (!user) return undefined;
  return data ? user[data] : user;
});

// Convenience: tenant id ALWAYS from verified user context, never from input.
export const CurrentTenant = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const request = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!request.user?.companyId) throw new Error('No tenant context');
  return request.user.companyId;
});
