import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
@Injectable()
export class CustomerJwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly config: ConfigService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { user?: any }>();
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException('Faça login para acessar sua conta.');
    try {
      const payload = await this.jwt.verifyAsync(token, { secret: this.config.get<string>('jwt.accessSecret') ?? 'dev-access-secret' });
      if (payload.type !== 'customer' || !payload.customerId || !payload.companyId) throw new Error('Invalid customer token');
      request.user = { customerId: payload.customerId, companyId: payload.companyId, accountId: payload.sub };
      return true;
    } catch { throw new UnauthorizedException('Sessão inválida ou expirada. Entre novamente.'); }
  }
}
