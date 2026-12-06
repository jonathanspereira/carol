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
exports.RecipesModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const products_module_1 = require("../products/products.module");
const products_service_1 = require("../products/products.service");
class RecipeItemDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RecipeItemDto.prototype, "ingredientId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeItemDto.prototype, "quantity", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RecipeItemDto.prototype, "unit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeItemDto.prototype, "wasteFactorPercent", void 0);
class RecipeDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeDto.prototype, "yieldQuantity", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RecipeDto.prototype, "yieldUnit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeDto.prototype, "laborCost", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeDto.prototype, "packagingCost", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RecipeDto.prototype, "indirectCost", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => RecipeItemDto),
    __metadata("design:type", Array)
], RecipeDto.prototype, "items", void 0);
let RecipesController = class RecipesController {
    constructor(prisma, products) {
        this.prisma = prisma;
        this.products = products;
    }
    async get(companyId, productId) { await this.prisma.product.findFirstOrThrow({ where: { id: productId, companyId } }); return this.prisma.recipe.findFirst({ where: { productId, companyId }, include: { items: { include: { ingredient: true } } } }); }
    async upsert(companyId, productId, dto) { await this.prisma.product.findFirstOrThrow({ where: { id: productId, companyId } }); const ids = dto.items.map((i) => i.ingredientId); const count = await this.prisma.ingredient.count({ where: { id: { in: ids }, companyId } }); if (count !== ids.length)
        throw new common_1.BadRequestException('Insumo inválido na receita'); const recipe = await this.prisma.$transaction(async (tx) => { const existing = await tx.recipe.findFirst({ where: { productId, companyId } }); const base = { yieldQuantity: dto.yieldQuantity ?? 1, yieldUnit: dto.yieldUnit ?? 'unit', laborCost: dto.laborCost ?? 0, packagingCost: dto.packagingCost ?? 0, indirectCost: dto.indirectCost ?? 0 }; let rec; if (existing) {
        await tx.recipeItem.deleteMany({ where: { recipeId: existing.id } });
        rec = await tx.recipe.update({ where: { id: existing.id }, data: base });
    }
    else
        rec = await tx.recipe.create({ data: { companyId, productId, ...base } }); await tx.recipeItem.createMany({ data: dto.items.map((i) => ({ companyId, recipeId: rec.id, ingredientId: i.ingredientId, quantity: i.quantity, unit: i.unit, wasteFactorPercent: i.wasteFactorPercent ?? 0 })) }); return rec; }); await this.products.recomputeCost(companyId, productId); return this.prisma.recipe.findUniqueOrThrow({ where: { id: recipe.id }, include: { items: true } }); }
};
__decorate([
    (0, common_1.Get)('product/:productId'),
    (0, permissions_decorator_1.RequirePermissions)('recipes.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('productId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], RecipesController.prototype, "get", null);
__decorate([
    (0, common_1.Put)('product/:productId'),
    (0, permissions_decorator_1.RequirePermissions)('recipes.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('productId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, RecipeDto]),
    __metadata("design:returntype", Promise)
], RecipesController.prototype, "upsert", null);
RecipesController = __decorate([
    (0, swagger_1.ApiTags)('recipes'),
    (0, common_1.Controller)('recipes'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, products_service_1.ProductsService])
], RecipesController);
let RecipesModule = class RecipesModule {
};
exports.RecipesModule = RecipesModule;
exports.RecipesModule = RecipesModule = __decorate([
    (0, common_1.Module)({ imports: [products_module_1.ProductsModule], controllers: [RecipesController] })
], RecipesModule);
//# sourceMappingURL=recipes.module.js.map