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
exports.CustomersModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const pagination_1 = require("../../common/utils/pagination");
class AddressDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "street", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "number", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "complement", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "neighborhood", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "city", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "state", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "postalCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "reference", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AddressDto.prototype, "label", void 0);
class CustomerDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CustomerDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CustomerDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CustomerDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CustomerDto.prototype, "cpf", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CustomerDto.prototype, "notes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CustomerDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => AddressDto),
    __metadata("design:type", Array)
], CustomerDto.prototype, "addresses", void 0);
let CustomersController = class CustomersController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(companyId, q) { const { page, pageSize } = (0, pagination_1.normalizePagination)({ page: Number(q.page), pageSize: Number(q.pageSize) }); const s = q.search?.trim(); const where = { companyId, deletedAt: null, ...(s ? { OR: [{ name: { contains: s, mode: 'insensitive' } }, { phone: { contains: s } }, { email: { contains: s, mode: 'insensitive' } }, { cpf: { contains: s.replace(/\D/g, '') } }] } : {}) }; const [data, total] = await this.prisma.$transaction([this.prisma.customer.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { name: 'asc' }, include: { addresses: true } }), this.prisma.customer.count({ where })]); return (0, pagination_1.buildPaginated)(data, total, page, pageSize); }
    async ranking(companyId, from, to) {
        const createdAt = { gte: from ? new Date(from) : undefined, lte: to ? new Date(to + 'T23:59:59.999Z') : undefined };
        const orders = await this.prisma.order.findMany({ where: { companyId, customerId: { not: null }, status: { not: 'CANCELLED' }, createdAt }, select: { customerId: true, total: true, createdAt: true, customer: { select: { id: true, name: true, phone: true } } } });
        const agg = new Map();
        for (const o of orders) {
            const cid = o.customerId;
            const cur = agg.get(cid) ?? { customerId: cid, name: o.customer?.name ?? '', phone: o.customer?.phone ?? null, orderCount: 0, totalSpent: 0 };
            cur.orderCount += 1;
            cur.totalSpent += Number(o.total);
            agg.set(cid, cur);
        }
        return [...agg.values()].sort((a, b) => b.orderCount - a.orderCount || b.totalSpent - a.totalSpent);
    }
    async orders(companyId, id, from, to) { const createdAt = { gte: from ? new Date(from) : undefined, lte: to ? new Date(to + 'T23:59:59.999Z') : undefined }; return this.prisma.order.findMany({ where: { companyId, customerId: id, createdAt, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'desc' }, take: 200 }); }
    get(companyId, id) { return this.prisma.customer.findFirstOrThrow({ where: { id, companyId, deletedAt: null }, include: { addresses: true, orders: { take: 20, orderBy: { createdAt: 'desc' } } } }); }
    create(companyId, dto) { return this.prisma.customer.create({ data: { companyId, name: dto.name, phone: dto.phone, email: dto.email, cpf: dto.cpf, notes: dto.notes, active: dto.active ?? true, addresses: { create: (dto.addresses ?? []).map((a) => ({ ...a, companyId })) } }, include: { addresses: true } }); }
    async update(companyId, id, dto) { await this.prisma.customer.findFirstOrThrow({ where: { id, companyId, deletedAt: null } }); return this.prisma.customer.update({ where: { id }, data: { name: dto.name, phone: dto.phone, email: dto.email, cpf: dto.cpf, notes: dto.notes, active: dto.active }, include: { addresses: true } }); }
    async remove(companyId, id) { await this.prisma.customer.findFirstOrThrow({ where: { id, companyId } }); await this.prisma.customer.update({ where: { id }, data: { deletedAt: new Date(), active: false } }); return { id, deleted: true }; }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('customers.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], CustomersController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('ranking'),
    (0, permissions_decorator_1.RequirePermissions)('customers.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", Promise)
], CustomersController.prototype, "ranking", null);
__decorate([
    (0, common_1.Get)(':id/orders'),
    (0, permissions_decorator_1.RequirePermissions)('customers.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], CustomersController.prototype, "orders", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('customers.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "get", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.RequirePermissions)('customers.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, CustomerDto]),
    __metadata("design:returntype", void 0)
], CustomersController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('customers.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], CustomersController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('customers.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], CustomersController.prototype, "remove", null);
CustomersController = __decorate([
    (0, swagger_1.ApiTags)('customers'),
    (0, common_1.Controller)('customers'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], CustomersController);
let CustomersModule = class CustomersModule {
};
exports.CustomersModule = CustomersModule;
exports.CustomersModule = CustomersModule = __decorate([
    (0, common_1.Module)({ controllers: [CustomersController] })
], CustomersModule);
//# sourceMappingURL=customers.module.js.map