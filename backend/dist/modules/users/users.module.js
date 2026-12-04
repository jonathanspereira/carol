"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const prisma_service_1 = require("../../database/prisma.service");
const auth_service_1 = require("../auth/services/auth.service");
const auth_module_1 = require("../auth/auth.module");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const pagination_1 = require("../../common/utils/pagination");
class CreateUserDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)(),
    __metadata("design:type", String)
], CreateUserDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], CreateUserDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(8),
    __metadata("design:type", String)
], CreateUserDto.prototype, "password", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateUserDto.prototype, "roleSlug", void 0);
class UpdateUserDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateUserDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateUserDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateUserDto.prototype, "roleSlug", void 0);
let UsersController = class UsersController {
    constructor(prisma, auth) {
        this.prisma = prisma;
        this.auth = auth;
    }
    async list(companyId, q) { const { page, pageSize } = (0, pagination_1.normalizePagination)({ page: Number(q.page), pageSize: Number(q.pageSize) }); const where = { companyId, deletedAt: null, ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' } }, { email: { contains: q.search, mode: 'insensitive' } }] } : {}) }; const [data, total] = await this.prisma.$transaction([this.prisma.user.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: 'desc' }, include: { roles: { include: { role: true } } } }), this.prisma.user.count({ where })]); return (0, pagination_1.buildPaginated)(data.map((u) => ({ id: u.id, name: u.name, email: u.email, active: u.active, roles: u.roles.map((r) => r.role.slug), createdAt: u.createdAt })), total, page, pageSize); }
    async create(companyId, dto) { const email = dto.email.toLowerCase().trim(); if (await this.prisma.user.findFirst({ where: { companyId, email } }))
        throw new common_1.ConflictException('E-mail já cadastrado na empresa'); const passwordHash = await this.auth.hashPassword(dto.password); const user = await this.prisma.user.create({ data: { companyId, name: dto.name, email, passwordHash } }); if (dto.roleSlug)
        await this.assignRole(user.id, companyId, dto.roleSlug); return { id: user.id, name: user.name, email: user.email, active: user.active }; }
    async update(companyId, id, dto) { const user = await this.prisma.user.findFirst({ where: { id, companyId, deletedAt: null } }); if (!user)
        throw new common_1.BadRequestException('Usuário não encontrado'); await this.prisma.user.update({ where: { id }, data: { name: dto.name ?? user.name, active: dto.active ?? user.active } }); if (dto.roleSlug)
        await this.assignRole(id, companyId, dto.roleSlug); return { id, updated: true }; }
    async deactivate(companyId, id) { const res = await this.prisma.user.updateMany({ where: { id, companyId }, data: { active: false } }); await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } }); return { id, active: false, affected: res.count }; }
    async assignRole(userId, companyId, slug) { const role = await this.prisma.role.findFirst({ where: { companyId, slug } }); if (!role)
        throw new common_1.BadRequestException(`Papel não encontrado: ${slug}`); await this.prisma.userRole.deleteMany({ where: { userId } }); await this.prisma.userRole.create({ data: { userId, roleId: role.id } }); }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('users.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.RequirePermissions)('users.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, CreateUserDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('users.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, UpdateUserDto]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/deactivate'),
    (0, permissions_decorator_1.RequirePermissions)('users.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], UsersController.prototype, "deactivate", null);
UsersController = __decorate([
    (0, swagger_1.ApiTags)('users'),
    (0, common_1.Controller)('users'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, auth_service_1.AuthService])
], UsersController);
let UsersModule = class UsersModule {
};
exports.UsersModule = UsersModule;
exports.UsersModule = UsersModule = __decorate([
    (0, common_1.Module)({ imports: [auth_module_1.AuthModule], controllers: [UsersController] })
], UsersModule);
//# sourceMappingURL=users.module.js.map