import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'; import { Reflector } from '@nestjs/core'; import { AuthGuard } from '@nestjs/passport'; import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
@Injectable() export class JwtAuthGuard extends AuthGuard('jwt') { constructor(private readonly reflector: Reflector) { super(); }
  canActivate(c: ExecutionContext) { const pub = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [c.getHandler(), c.getClass()]); if (pub) return true; return super.canActivate(c); }
  handleRequest<T>(err: unknown, user: T): T { if (err || !user) throw err instanceof Error ? err : new UnauthorizedException('Authentication required'); return user; } }
