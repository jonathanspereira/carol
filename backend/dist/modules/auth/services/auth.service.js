"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const config_1 = require("@nestjs/config");
const crypto_1 = require("crypto");
const argon2 = __importStar(require("argon2"));
const prisma_service_1 = require("../../../database/prisma.service");
const audit_service_1 = require("../../audit/audit.service");
const permissions_1 = require("../../../common/constants/permissions");
const cnpj_1 = require("../../../common/utils/cnpj");
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 60 * 60 * 1000;
let AuthService = class AuthService {
    constructor(prisma, jwt, config, audit) {
        this.prisma = prisma;
        this.jwt = jwt;
        this.config = config;
        this.audit = audit;
    }
    pepper(p) { return p + (this.config.get('passwordPepper') ?? ''); }
    async onModuleInit() { try {
        await this.ensurePermissions();
    }
    catch { } }
    async ensurePermissions() { await this.prisma.permission.createMany({ data: permissions_1.PERMISSIONS.map((key) => ({ key })), skipDuplicates: true }); }
    async hashPassword(p) { return argon2.hash(this.pepper(p), { type: argon2.argon2id }); }
    async verifyPassword(hash, p) { try {
        return await argon2.verify(hash, this.pepper(p));
    }
    catch {
        return false;
    } }
    sha256(s) { return (0, crypto_1.createHash)('sha256').update(s).digest('hex'); }
    async registerCompany(dto) {
        if (dto.password !== dto.passwordConfirmation)
            throw new common_1.BadRequestException('As senhas não coincidem');
        const cnpj = (0, cnpj_1.normalizeCnpj)(dto.cnpj);
        if (!(0, cnpj_1.isValidCnpj)(cnpj))
            throw new common_1.BadRequestException('CNPJ inválido');
        const email = dto.email.toLowerCase().trim();
        if (await this.prisma.company.findFirst({ where: { cnpj } }))
            throw new common_1.ConflictException('CNPJ já cadastrado');
        const passwordHash = await this.hashPassword(dto.password);
        await this.ensurePermissions();
        const allPermissions = await this.prisma.permission.findMany();
        const permByKey = new Map(allPermissions.map((perm) => [perm.key, perm.id]));
        const company = await this.prisma.company.create({ data: { name: dto.businessName, cnpj, email } });
        await this.prisma.role.createMany({ data: permissions_1.ROLES.map((slug) => ({ companyId: company.id, name: slug, slug, isSystem: true })) });
        const roles = await this.prisma.role.findMany({ where: { companyId: company.id } });
        const rp = [];
        for (const role of roles) {
            const perms = permissions_1.ROLE_PERMISSIONS[role.slug] ?? [];
            for (const key of perms) {
                const pid = permByKey.get(key);
                if (pid)
                    rp.push({ roleId: role.id, permissionId: pid });
            }
        }
        if (rp.length)
            await this.prisma.rolePermission.createMany({ data: rp });
        const ownerRole = roles.find((r) => r.slug === 'OWNER');
        const user = await this.prisma.user.create({ data: { companyId: company.id, name: dto.ownerName, email, passwordHash } });
        if (ownerRole)
            await this.prisma.userRole.create({ data: { userId: user.id, roleId: ownerRole.id } });
        await this.prisma.companySettings.create({ data: { companyId: company.id, businessName: dto.businessName, cnpj, email } });
        await this.prisma.cashRegister.create({ data: { companyId: company.id, name: 'Caixa Principal' } });
        const result = { company, user };
        await this.audit.record({ companyId: result.company.id, userId: result.user.id, action: 'company.register', entityType: 'Company', entityId: result.company.id });
        return this.issueTokens(result.user.id);
    }
    async login(dto, ip, userAgent) { const email = dto.email.toLowerCase().trim(); const user = await this.prisma.user.findFirst({ where: { email, active: true, deletedAt: null } }); if (!user)
        throw new common_1.UnauthorizedException('Credenciais inválidas'); if (!(await this.verifyPassword(user.passwordHash, dto.password)))
        throw new common_1.UnauthorizedException('Credenciais inválidas'); const company = await this.prisma.company.findUnique({ where: { id: user.companyId } }); if (!company?.active)
        throw new common_1.UnauthorizedException('Empresa inativa'); await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }); await this.audit.record({ companyId: user.companyId, userId: user.id, action: 'auth.login', entityType: 'User', entityId: user.id, ip }); return this.issueTokens(user.id, ip, userAgent); }
    async issueTokens(userId, ip, userAgent) { const user = await this.loadAuthUser(userId); const payload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' }; const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get('jwt.accessSecret'), expiresIn: this.config.get('jwt.accessExpiresIn') ?? '15m' }); const refreshToken = (0, crypto_1.randomBytes)(48).toString('hex'); await this.prisma.refreshToken.create({ data: { userId, tokenHash: this.sha256(refreshToken), expiresAt: new Date(Date.now() + REFRESH_TTL_MS), ip, userAgent } }); return { accessToken, refreshToken, user }; }
    async refresh(refreshToken, ip, userAgent) { if (!refreshToken)
        throw new common_1.UnauthorizedException('Refresh token ausente'); const stored = await this.prisma.refreshToken.findFirst({ where: { tokenHash: this.sha256(refreshToken) } }); if (!stored)
        throw new common_1.UnauthorizedException('Refresh token inválido'); if (stored.revokedAt) {
        await this.prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
        throw new common_1.UnauthorizedException('Refresh token reutilizado');
    } if (stored.expiresAt < new Date())
        throw new common_1.UnauthorizedException('Refresh token expirado'); const user = await this.loadAuthUser(stored.userId); const newRefresh = (0, crypto_1.randomBytes)(48).toString('hex'); await this.prisma.$transaction(async (tx) => { const created = await tx.refreshToken.create({ data: { userId: stored.userId, tokenHash: this.sha256(newRefresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS), ip, userAgent } }); await tx.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date(), replacedByTokenId: created.id } }); }); const payload = { sub: user.userId, companyId: user.companyId, email: user.email, name: user.name, roles: user.roles, permissions: user.permissions, type: 'access' }; const accessToken = await this.jwt.signAsync(payload, { secret: this.config.get('jwt.accessSecret'), expiresIn: this.config.get('jwt.accessExpiresIn') ?? '15m' }); return { accessToken, refreshToken: newRefresh, user }; }
    async logout(refreshToken, userId) { if (!refreshToken)
        return; await this.prisma.refreshToken.updateMany({ where: { tokenHash: this.sha256(refreshToken), revokedAt: null }, data: { revokedAt: new Date() } }); if (userId)
        await this.audit.record({ userId, action: 'auth.logout', entityType: 'User', entityId: userId }); }
    async forgotPassword(email) { const user = await this.prisma.user.findFirst({ where: { email: email.toLowerCase().trim(), active: true } }); if (!user)
        return { message: 'Se o e-mail existir, enviaremos instruções.' }; const token = (0, crypto_1.randomBytes)(32).toString('hex'); await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: this.sha256(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }); const expose = (this.config.get('env') ?? 'development') !== 'production'; return { message: 'Se o e-mail existir, enviaremos instruções.', ...(expose ? { resetToken: token } : {}) }; }
    async resetPassword(token, password, passwordConfirmation) { if (password !== passwordConfirmation)
        throw new common_1.BadRequestException('As senhas não coincidem'); const stored = await this.prisma.passwordResetToken.findFirst({ where: { tokenHash: this.sha256(token), status: 'PENDING' } }); if (!stored || stored.expiresAt < new Date())
        throw new common_1.BadRequestException('Token inválido ou expirado'); const passwordHash = await this.hashPassword(password); await this.prisma.$transaction(async (tx) => { await tx.user.update({ where: { id: stored.userId }, data: { passwordHash } }); await tx.passwordResetToken.update({ where: { id: stored.id }, data: { status: 'USED' } }); await tx.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } }); }); }
    async loadAuthUser(userId) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } }
        });
        if (!user || !user.active || user.deletedAt)
            throw new common_1.UnauthorizedException('Usuário inativo');
        const roles = user.roles.map((ur) => ur.role.slug);
        const permissions = [...new Set(user.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.key)))];
        return { userId: user.id, companyId: user.companyId, email: user.email, name: user.name, roles, permissions };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, jwt_1.JwtService, config_1.ConfigService, audit_service_1.AuditService])
], AuthService);
//# sourceMappingURL=auth.service.js.map