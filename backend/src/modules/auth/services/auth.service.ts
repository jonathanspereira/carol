import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common'; import { JwtService } from '@nestjs/jwt'; import { ConfigService } from '@nestjs/config'; import { createHash, randomBytes } from 'crypto'; import * as argon2 from 'argon2';
import { PrismaService } from '../../../database/prisma.service'; import { AuditService } from '../../audit/audit.service'; import { PERMISSIONS, ROLES, ROLE_PERMISSIONS, RoleSlug } from '../../../common/constants/permissions'; import { isValidCnpj, normalizeCnpj } from '../../../common/utils/cnpj'; import { AuthUser, JwtPayload } from '../../../common/interfaces/auth-user.interface'; import { RegisterCompanyDto, LoginDto } from '../dto/auth.dto';
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; const RESET_TTL_MS = 60 * 60 * 1000;
export interface TokenPair { accessToken: string; refreshToken: string; user: AuthUser; }
@Injectable() export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly config: ConfigService, private readonly audit: AuditService) {}
  private pepper(p: string): string { return p + (this.config.get<string>('passwordPepper') ?? ''); }
  async onModuleInit(): Promise<void> { try { await this.ensurePermissions(); } catch { /* don't block startup; retried per-request + DB may not be ready yet */ } }

  async ensurePermissions(): Promise<void> { await this.prisma.permission.createMany({ data: PERMISSIONS.map((key) => ({ key })), skipDuplicates: true }); }

  async hashPassword(p: string): Promise<string> { return argon2.hash(this.pepper(p), { type: argon2.argon2id }); }
  async verifyPassword(hash: string, p: string): Promise<boolean> { try { return await argon2.verify(hash, this.pepper(p)); } catch { return false; } }
  private sha256(s: string): string { return createHash('sha256').update(s).digest('hex'); }

  async registerCompany(dto: RegisterCompanyDto): Promise<TokenPair> {
    if (dto.password !== dto.passwordConfirmation) throw new BadRequestException('As senhas não coincidem');
    const cnpj = normalizeCnpj(dto.cnpj); if (!isValidCnpj(cnpj)) throw new BadRequestException('CNPJ inválido');
    const email = dto.email.toLowerCase().trim(); if (await this.prisma.company.findFirst({ where: { cnpj } })) throw new ConflictException('CNPJ já cadastrado');
    const passwordHash = await this.hashPassword(dto.password);
    // Ensure global permissions exist (idempotent, OUTSIDE the transaction, single bulk insert).
    await this.ensurePermissions();
    // Load permission ids once.
    const allPermissions = await this.prisma.permission.findMany();
    const permByKey = new Map(allPermissions.map((perm) => [perm.key, perm.id]));

    // Sequential (no interactive $transaction) => cannot hit transaction timeout;
    // also safe on PgBouncer/Supabase transaction pooling. Registration does not
    // require all-or-nothing rollback.
    const company = await this.prisma.company.create({ data: { name: dto.businessName, cnpj, email } });
    await this.prisma.role.createMany({ data: ROLES.map((slug) => ({ companyId: company.id, name: slug, slug, isSystem: true })) });
    const roles = await this.prisma.role.findMany({ where: { companyId: company.id } });
    const rp: { roleId: string; permissionId: string }[] = [];
    for (const role of roles) {
      const perms = ROLE_PERMISSIONS[role.slug as RoleSlug] ?? [];
      for (const key of perms as string[]) { const pid = permByKey.get(key); if (pid) rp.push({ roleId: role.id, permissionId: pid }); }
    }
    if (rp.length) await this.prisma.rolePermission.createMany({ data: rp });
    const ownerRole = roles.find((r) => r.slug === 'OWNER');
    const user = await this.prisma.user.create({ data: { companyId: company.id, name: dto.ownerName, email, passwordHash } });
    if (ownerRole) await this.prisma.userRole.create({ data: { userId: user.id, roleId: ownerRole.id } });
    await this.prisma.companySettings.create({ data: { companyId: company.id, businessName: dto.businessName, cnpj, email } });
    await this.prisma.cashRegister.create({ data: { companyId: company.id, name: 'Caixa Principal' } });
    const result = { company, user };
    await this.audit.record({ companyId: result.company.id, userId: result.user.id, action: 'company.register', entityType: 'Company', entityId: result.company.id });
    return this.issueTokens(result.user.id);
  }

  async login(dto: LoginDto, ip?: string, userAgent?: string): Promise<TokenPair> { const email = dto.email.toLowerCase().trim(); const user = await this.prisma.user.findFirst({ where: { email, active: true, deletedAt: null } }); if (!user) throw new UnauthorizedException('Credenciais inválidas'); if (!(await this.verifyPassword(user.passwordHash, dto.password))) throw new UnauthorizedException('Credenciais inválidas'); const company = await this.prisma.company.findUnique({ where: { id: user.companyId } }); if (!company?.active) throw new UnauthorizedException('Empresa inativa'); await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }); await this.audit.record({ companyId: user.companyId, userId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ip }); return this.issueTokens(user.id, ip, userAgent); }

  async issueTokens(userId: string, ip?: string, userAgent?: string): Promise<TokenPair> { const user = await this.loadAuthUser(userId); const payload: JwtPayload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' }; const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: this.config.get<string>('jwt.accessExpiresIn') ?? '15m' }); const refreshToken = randomBytes(48).toString('hex'); await this.prisma.refreshToken.create({ data: { userId, tokenHash: this.sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_MS), ip, userAgent } }); return { accessToken, refreshToken, user }; }

  async refresh(refreshToken: string, ip?: string, userAgent?: string): Promise<TokenPair> { if (!refreshToken) throw new UnauthorizedException('Refresh token ausente'); const stored = await this.prisma.refreshToken.findFirst({ where: { tokenHash: this.sha256(refreshToken) } }); if (!stored) throw new UnauthorizedException('Refresh token inválido'); if (stored.revokedAt) { await this.prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } }); throw new UnauthorizedException('Refresh token reutilizado'); } if (stored.expiresAt < new Date()) throw new UnauthorizedException('Refresh token expirado'); const user = await this.loadAuthUser(stored.userId); const newRefresh = randomBytes(48).toString('hex'); await this.prisma.$transaction(async (tx) => { const created = await tx.refreshToken.create({ data: { userId: stored.userId, tokenHash: this.sha256(newRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS), ip, userAgent } }); await tx.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date(), replacedByTokenId: created.id } }); }); const payload: JwtPayload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' }; const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get<string>('jwt.accessSecret'), expiresIn: this.config.get<string>('jwt.accessExpiresIn') ?? '15m' }); return { accessToken, refreshToken: newRefresh, user }; }

  async logout(refreshToken: string, userId?: string): Promise<void> { if (!refreshToken) return; await this.prisma.refreshToken.updateMany({ where: { tokenHash: this.sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } }); if (userId) await this.audit.record({ userId, action: 'auth.logout', entityType: 'User', entityId: userId }); }

  async forgotPassword(email: string): Promise<{ message: string; resetToken?: string }> { const user = await this.prisma.user.findFirst({ where: { email: email.toLowerCase().trim(), active: true } }); if (!user) return { message: 'Se o e-mail existir, enviaremos instruções.' }; const token = randomBytes(32).toString('hex'); await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: this.sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }); const expose = (this.config.get<string>('env') ?? 'development') !== 'production'; return { message: 'Se o e-mail existir, enviaremos instruções.', ...(expose ? { resetToken: token } : {}) }; }

  async resetPassword(token: string, password: string, passwordConfirmation: string): Promise<void> { if (password !== passwordConfirmation) throw new BadRequestException('As senhas não coincidem'); const stored = await this.prisma.passwordResetToken.findFirst({ where: { tokenHash: this.sha256(token), status: 'PENDING' } }); if (!stored || stored.expiresAt < new Date()) throw new BadRequestException('Token inválido ou expirado'); const passwordHash = await this.hashPassword(password); await this.prisma.$transaction(async (tx) => { await tx.user.update({ where: { id: stored.userId }, data: { passwordHash } }); await tx.passwordResetToken.update({ where: { id: stored.id }, data: { status: 'USED' } }); await tx.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } }); }); }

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
