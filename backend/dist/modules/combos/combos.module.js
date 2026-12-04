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
exports.CombosModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const combo_pricing_service_1 = require("./services/combo-pricing.service");
const pricing_module_1 = require("../pricing/pricing.module");
class ComboItemDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ComboItemDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], ComboItemDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ComboItemDto.prototype, "optional", void 0);
class ComboDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ComboDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ComboDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], ComboDto.prototype, "comboPrice", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], ComboDto.prototype, "discountPercent", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ComboDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ComboItemDto),
    __metadata("design:type", Array)
], ComboDto.prototype, "items", void 0);
let CombosController = class CombosController {
    constructor(prisma, pricing) {
        this.prisma = prisma;
        this.pricing = pricing;
    }
    list(companyId) { return this.prisma.combo.findMany({ where: { companyId, deletedAt: null }, include: { items: true }, orderBy: { name: 'asc' } }); }
    async upsert(companyId, id, dto) { const productIds = dto.items.map((i) => i.productId); const count = await this.prisma.product.count({ where: { id: { in: productIds }, companyId } }); if (count !== productIds.length)
        throw new common_1.BadRequestException('Produto inválido no combo'); const combo = await this.prisma.$transaction(async (tx) => { const existing = await tx.combo.findFirst({ where: { id, companyId } }); const base = { name: dto.name, description: dto.description, comboPrice: dto.comboPrice, discountPercent: dto.discountPercent ?? 0, active: dto.active ?? true }; let c; if (existing) {
        await tx.comboItem.deleteMany({ where: { comboId: id } });
        c = await tx.combo.update({ where: { id }, data: base });
    }
    else
        c = await tx.combo.create({ data: { companyId, ...base } }); await tx.comboItem.createMany({ data: dto.items.map((i) => ({ companyId, comboId: c.id, productId: i.productId, quantity: i.quantity, optional: i.optional ?? false })) }); return c; }); return this.prisma.combo.findUniqueOrThrow({ where: { id: combo.id }, include: { items: true } }); }
    async calculate(companyId, id, body) { const combo = await this.prisma.combo.findFirst({ where: { id, companyId }, include: { items: { include: { product: true } } } }); if (!combo)
        throw new common_1.BadRequestException('Combo não encontrado'); return this.pricing.calculate(combo.items.map((i) => ({ unitPrice: i.product.salePrice, unitCost: i.product.totalCost, quantity: i.quantity, optional: i.optional })), { comboPrice: combo.comboPrice, discountPercent: combo.discountPercent, includeOptional: body?.includeOptional }); }
};
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], CombosController.prototype, "list", null);
__decorate([
    (0, common_1.Put)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('combos.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, ComboDto]),
    __metadata("design:returntype", Promise)
], CombosController.prototype, "upsert", null);
__decorate([
    (0, common_1.Post)(':id/calculate'),
    (0, permissions_decorator_1.RequirePermissions)('pricing.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], CombosController.prototype, "calculate", null);
CombosController = __decorate([
    (0, swagger_1.ApiTags)('combos'),
    (0, common_1.Controller)('combos'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, combo_pricing_service_1.ComboPricingService])
], CombosController);
let CombosModule = class CombosModule {
};
exports.CombosModule = CombosModule;
exports.CombosModule = CombosModule = __decorate([
    (0, common_1.Module)({ imports: [pricing_module_1.PricingModule], controllers: [CombosController], exports: [] })
], CombosModule);
//# sourceMappingURL=combos.module.js.map