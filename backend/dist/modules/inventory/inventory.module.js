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
exports.InventoryModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const inventory_deduction_service_1 = require("./services/inventory-deduction.service");
const money_1 = require("../../common/utils/money");
class AdjustDto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], AdjustDto.prototype, "delta", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], AdjustDto.prototype, "reason", void 0);
class MovementDto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], MovementDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MovementDto.prototype, "reason", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], MovementDto.prototype, "unitCost", void 0);
let InventoryController = class InventoryController {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(companyId) { const items = await this.prisma.inventory.findMany({ where: { companyId }, include: { ingredient: true, product: true }, orderBy: { updatedAt: 'desc' } }); return { items, alerts: items.filter((i) => i.currentQuantity.lte(i.minQuantity)) }; }
    movements(companyId) { return this.prisma.inventoryMovement.findMany({ where: { companyId }, orderBy: { occurredAt: 'desc' }, take: 200 }); }
    adjust(companyId, user, inventoryId, dto) { return this.move(companyId, user.userId, inventoryId, (0, money_1.toDecimal)(dto.delta), 'ADJUSTMENT', dto.reason ?? 'Ajuste'); }
    async entry(companyId, user, inventoryId, dto) { if (dto.quantity <= 0)
        throw new common_1.BadRequestException('Quantidade deve ser positiva'); return this.move(companyId, user.userId, inventoryId, (0, money_1.toDecimal)(dto.quantity), 'PURCHASE', dto.reason ?? 'Entrada', dto.unitCost); }
    async exit(companyId, user, inventoryId, dto) { if (dto.quantity <= 0)
        throw new common_1.BadRequestException('Quantidade deve ser positiva'); return this.move(companyId, user.userId, inventoryId, (0, money_1.toDecimal)(dto.quantity).neg(), 'LOSS', dto.reason ?? 'Saída'); }
    async move(companyId, operatorId, inventoryId, delta, type, reason, unitCost) { return this.prisma.$transaction(async (tx) => { const inv = await tx.inventory.findFirst({ where: { id: inventoryId, companyId } }); if (!inv)
        throw new common_1.BadRequestException('Item de inventário não encontrado'); const newQty = inv.currentQuantity.plus(delta); const updated = await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } }); await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type, quantity: delta, balanceAfter: newQty, unitCost: unitCost ?? inv.unitCost, operatorId, reason, referenceType: 'MANUAL' } }); return updated; }); }
};
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.RequirePermissions)('inventory.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('movements'),
    (0, permissions_decorator_1.RequirePermissions)('inventory.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InventoryController.prototype, "movements", null);
__decorate([
    (0, common_1.Post)(':inventoryId/adjust'),
    (0, permissions_decorator_1.RequirePermissions)('inventory.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('inventoryId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, AdjustDto]),
    __metadata("design:returntype", void 0)
], InventoryController.prototype, "adjust", null);
__decorate([
    (0, common_1.Post)(':inventoryId/entry'),
    (0, permissions_decorator_1.RequirePermissions)('inventory.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('inventoryId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, MovementDto]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "entry", null);
__decorate([
    (0, common_1.Post)(':inventoryId/exit'),
    (0, permissions_decorator_1.RequirePermissions)('inventory.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Param)('inventoryId')),
    __param(3, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, MovementDto]),
    __metadata("design:returntype", Promise)
], InventoryController.prototype, "exit", null);
InventoryController = __decorate([
    (0, swagger_1.ApiTags)('inventory'),
    (0, common_1.Controller)('inventory'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], InventoryController);
let InventoryModule = class InventoryModule {
};
exports.InventoryModule = InventoryModule;
exports.InventoryModule = InventoryModule = __decorate([
    (0, common_1.Module)({ controllers: [InventoryController], providers: [inventory_deduction_service_1.InventoryDeductionService], exports: [inventory_deduction_service_1.InventoryDeductionService] })
], InventoryModule);
//# sourceMappingURL=inventory.module.js.map