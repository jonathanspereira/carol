import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { PERMISSIONS, ROLES, ROLE_PERMISSIONS, RoleSlug } from '../../../common/constants/permissions';
import { isValidCnpj, normalizeCnpj } from '../../../common/utils/cnpj';
import { AuthUser, JwtPayload } from '../../../common/interfaces/auth-user.interface';
import { RegisterCompanyDto } from '../dto/register-company.dto';
import { LoginDto } from '../dto/login.dto';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService
  ) {}

  // ---------------------------------------------------------------- hashing
  private pepper(pwd: string): string {
    return pwd + (this.config.get<string>('passwordPepper') ?? '');
  }
  async hashPassword(password: string): Promise<string> {
    return argon2.hash(this.pepper(password), { type: argon2.argon2id });
  }
  async verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, this.pepper(password));
    } catch {
      return false;
    }
  }
  private sha256(s: string): string {
    return createHash('sha256').update(s).digest('hex');
  }

  // ------------------------------------------------------- company register
  async registerCompany(dto: RegisterCompanyDto): Promise<TokenPair> {
    if (dto.password !== dto.passwordConfirmation) throw new BadRequestException('As senhas não coincidem');
    const cnpj = normalizeCnpj(dto.cnpj);
    if (!isValidCnpj(cnpj)) throw new BadRequestException('CNPJ inválido');

    const email = dto.email.toLowerCase().trim();
    const existingCnpj = await this.prisma.company.findFirst({ where: { cnpj } });
    if (existingCnpj) throw new ConflictException('CNPJ já cadastrado');

    const passwordHash = await this.hashPassword(dto.password);

    const result = await this.prisma.$transaction(async (tx) => {
      const company = await tx.company.create({ data: { name: dto.businessName, cnpj, email } });
      // seed permissions
      for (const key of PERMISSIONS) {
        await tx.permission.upsert({ where: { key }, update: {}, create: { key } });
      }
      // seed system roles + permissions
      for (const slug of ROLES) {
        const role = await tx.role.create({
          data: { companyId: company.id, name: slug, slug, isSystem: true }
        });
        const perms = ROLE_PERMISSIONS[slug as RoleSlug] ?? [];
        const permRows = await tx.permission.findMany({ where: { key: { in: perms as string[] } } });
        await tx.rolePermission.createMany({
          data: permRows.map((p) => ({ roleId: role.id, permissionId: p.id }))
        });
      }
      const ownerRole = await tx.role.findFirst({ where: { companyId: company.id, slug: 'OWNER' } });
      const user = await tx.user.create({
        data: { companyId: company.id, name: dto.ownerName, email, passwordHash }
      });
      if (ownerRole) await tx.userRole.create({ data: { userId: user.id, roleId: ownerRole.id } });
      await tx.companySettings.create({ data: { companyId: company.id, businessName: dto.businessName, cnpj, email } });
      await tx.cashRegister.create({ data: { companyId: company.id, name: 'Caixa Principal' } });
      return { company, user };
    });

    await this.audit.record({ companyId: result.company.id, userId: result.user.id, action: 'company.register', entityType: 'Company', entityId: result.company.id });
    return this.issueTokens(result.user.id);
  }

  // ----------------------------------------------------------------- login
  async login(dto: LoginDto, ip?: string, userAgent?: string): Promise<TokenPair> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findFirst({ where: { email, active: true, deletedAt: null } });
    if (!user) throw new UnauthorizedException('Credenciais inválidas');
    const ok = await this.verifyPassword(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException('Credenciais inválidas');
    const company = await this.prisma.company.findUnique({ where: { id: user.companyId } });
    if (!company?.active) throw new UnauthorizedException('Empresa inativa');
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await this.audit.record({ companyId: user.companyId, userId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ip });
    return this.issueTokens(user.id, ip, userAgent);
  }

  // ----------------------------------------------------------------- tokens
  async issueTokens(userId: string, ip?: string, userAgent?: string): Promise<TokenPair> {
    const user = await this.loadAuthUser(userId);
    const payload: JwtPayload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' };
    const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: this.config.get<string>('jwt.accessExpiresIn') ?? '15m' });

    const refreshToken = randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
    await this.prisma.refreshToken.create({ data: { userId, tokenHash: this.sha256(refreshToken), expiresAt, ip, userAgent } });
    return { accessToken, refreshToken, user };
  }

  async refresh(refreshToken: string, ip?: string, userAgent?: string): Promise<TokenPair> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token ausente');
    const tokenHash = this.sha256(refreshToken);
    const stored = await this.prisma.refreshToken.findFirst({ where: { tokenHash } });
    if (!stored) throw new UnauthorizedException('Refresh token inválido');
    // reuse detection: a revoked/rotated token presented again => revoke chain
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      throw new UnauthorizedException('Refresh token reutilizado');
    }
    if (stored.expiresAt < new Date()) throw new UnauthorizedException('Refresh token expirado');

    // rotate: revoke old, issue new
    const user = await this.loadAuthUser(stored.userId);
    const newRefresh = randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({ data: { userId: stored.userId, tokenHash: this.sha256(newRefresh), expiresAt, ip, userAgent } });
      await tx.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date(), replacedByTokenId: created.id } });
    });
    const payload: JwtPayload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' };
    const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: this.config.get<string>('jwt.accessExpiresIn') ?? '15m' });
    return { accessToken, refreshToken: newRefresh, user };
  }

  async logout(refreshToken: string, userId?: string): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({ where: { tokenHash: this.sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } });
    if (userId) await this.audit.record({ userId, action: 'auth.logout', entityType: 'User', entityId: userId });
  }

  // ------------------------------------------------------- password recovery
  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> {
    const user = await this.prisma.user.findFirst({ where: { email: email.toLowerCase().trim(), active: true } });
    // Always return success to avoid user enumeration.
    if (!user) return { message: 'Se o e-mail existir, enviaremos instruções.' };
    const token = randomBytes(32).toString('hex');
    await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: this.sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } });
    // In production, dispatch email. Never expose token in production responses.
    const expose = (this.config.get<string>('env') ?? 'development') !== 'production';
    return { message: 'Se o e-mail existir, enviaremos instruções.', ...(expose ? { resetToken: token } : {}) };
  }

  async resetPassword(token: string, password: string, passwordConfirmation: string): Promise<void> {
    if (password !== passwordConfirmation) throw new BadRequestException('As senhas não coincidem');
    const stored = await this.prisma.passwordResetToken.findFirst({ where: { tokenHash: this.sha256(token), status: 'PENDING' } });
    if (!stored || stored.expiresAt < new Date()) throw new BadRequestException('Token inválido ou expirado');
    const passwordHash = await this.hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: stored.userId }, data: { passwordHash } });
      await tx.passwordResetToken.update({ where: { id: stored.id }, data: { status: 'USED' } });
      await tx.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    });
  }

  // ------------------------------------------------------------- auth user
  async loadAuthUser(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } }
    });
    if (!user || !user.active || user.deletedAt) throw new UnauthorizedException('Usuário inativo');
    const roles = user.roles.map((ur) => ur.role.slug);
    const permissions = [...new Set(user.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.key)))];
    return { userId: user.id, companyId: user.companyId, email: user.email, name: user.name, roles, permissions };
  }
}
