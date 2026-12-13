import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { AuthUser, JwtPayload } from '../../../common/interfaces/auth-user.interface';

const fromCookie = (req: Request): string | null =>
  (req as Request & { cookies?: Record<string, string> }).cookies?.carol_access ?? null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    const secret = config.get<string>('jwt.accessSecret');
    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET não configurado');
    }

    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        fromCookie,
      ]),
      ignoreExpiration: false,
      secretOrKey: secret,
      algorithms: ['HS256'],
    });
  }

  validate(payload: JwtPayload): AuthUser {
    // Refresh tokens and malformed/legacy tokens must never authenticate API requests.
    if (
      !payload ||
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.companyId !== 'string' ||
      !payload.companyId
    ) {
      throw new UnauthorizedException('Token de acesso inválido');
    }

    return {
      userId: payload.sub,
      companyId: payload.companyId,
      email: payload.email,
      name: payload.name,
      roles: Array.isArray(payload.roles) ? payload.roles : [],
      permissions: Array.isArray(payload.permissions) ? payload.permissions : [],
    };
  }
}
