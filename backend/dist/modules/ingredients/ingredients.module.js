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
exports.IngredientsModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const money_1 = require("../../common/utils/money");
class IngredientDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], IngredientDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], IngredientDto.prototype, "baseUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], IngredientDto.prototype, "purchaseUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], IngredientDto.prototype, "conversionFactor", void 0);
class PurchaseDto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], PurchaseDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PurchaseDto.prototype, "unit", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], PurchaseDto.prototype, "totalCost", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PurchaseDto.prototype, "supplier", void 0);
let IngredientsController = class IngredientsController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    list(companyId) { return this.prisma.ingredient.findMany({ where: { companyId, deletedAt: null }, include: { inventory: true }, orderBy: { name: 'asc' } }); }
    async create(companyId, dto) { const ingredient = await this.prisma.ingredient.create({ data: { companyId, name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit, conversionFactor: dto.conversionFactor ?? 1 } }); await this.prisma.inventory.create({ data: { companyId, target: 'INGREDIENT', ingredientId: ingredient.id, unit: dto.baseUnit } }); return ingredient; }
    async update(companyId, id, dto) { await this.prisma.ingredient.findFirstOrThrow({ where: { id, companyId } }); return this.prisma.ingredient.update({ where: { id }, data: { name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit, conversionFactor: dto.conversionFactor } }); }
    async purchase(companyId, id, dto) {
        const ingredient = await this.prisma.ingredient.findFirst({ where: { id, companyId }, include: { inventory: true } });
        if (!ingredient)
            throw new common_1.BadRequestException('Insumo não encontrado');
        if (dto.quantity <= 0 || dto.totalCost < 0)
            throw new common_1.BadRequestException('Valores inválidos');
        const conversion = dto.unit === ingredient.baseUnit ? (0, money_1.toDecimal)(1) : ingredient.conversionFactor;
        const baseQty = (0, money_1.toDecimal)(dto.quantity).times(conversion);
        const unitCost = baseQty.isZero() ? (0, money_1.toDecimal)(0) : (0, money_1.toDecimal)(dto.totalCost).div(baseQty);
        return this.prisma.$transaction(async (tx) => { const purchase = await tx.ingredientPurchase.create({ data: { companyId, ingredientId: id, quantity: dto.quantity, unit: dto.unit, totalCost: dto.totalCost, unitCost, supplier: dto.supplier } }); const inv = ingredient.inventory; if (inv) {
            const oldQty = inv.currentQuantity;
            const oldCost = inv.unitCost;
            const newQty = oldQty.plus(baseQty);
            const newAvg = newQty.isZero() ? unitCost : oldQty.times(oldCost).plus(baseQty.times(unitCost)).div(newQty);
            await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty, unitCost: newAvg } });
            await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'PURCHASE', quantity: baseQty, balanceAfter: newQty, unitCost, referenceType: 'INGREDIENT_PURCHASE', referenceId: purchase.id } });
        } await tx.ingredient.update({ where: { id }, data: { averageCost: unitCost } }); return purchase; });
    }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('products.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], IngredientsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.RequirePermissions)('ingredients.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, IngredientDto]),
    __metadata("design:returntype", Promise)
], IngredientsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.RequirePermissions)('ingredients.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", Promise)
], IngredientsController.prototype, "update", null);
__decorate([
    (0, common_1.Post)(':id/purchases'),
    (0, permissions_decorator_1.RequirePermissions)('inventory.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, PurchaseDto]),
    __metadata("design:returntype", Promise)
], IngredientsController.prototype, "purchase", null);
IngredientsController = __decorate([
    (0, swagger_1.ApiTags)('ingredients'),
    (0, common_1.Controller)('ingredients'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], IngredientsController);
let IngredientsModule = class IngredientsModule {
};
exports.IngredientsModule = IngredientsModule;
exports.IngredientsModule = IngredientsModule = __decorate([
    (0, common_1.Module)({ controllers: [IngredientsController] })
], IngredientsModule);
//# sourceMappingURL=ingredients.module.js.map