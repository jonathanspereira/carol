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
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const product_cost_service_1 = require("../pricing/services/product-cost.service");
const money_1 = require("../../common/utils/money");
let ProductsService = class ProductsService {
    constructor(prisma, cost) {
        this.prisma = prisma;
        this.cost = cost;
    }
    async recomputeCost(companyId, productId) { const product = await this.prisma.product.findFirst({ where: { id: productId, companyId } }); if (!product)
        return; const recipe = await this.prisma.recipe.findFirst({ where: { productId, companyId }, include: { items: { include: { ingredient: true } } } }); const settings = await this.prisma.companySettings.findUnique({ where: { companyId } }); let ingredientCost = (0, money_1.money)(product.costPrice); let packagingCost = (0, money_1.money)(0); let laborCost = (0, money_1.money)(0); let indirectCost = (0, money_1.money)(0); let totalCost = (0, money_1.money)(product.costPrice); if (recipe) {
        const b = this.cost.computeCostBreakdown({ yieldQuantity: recipe.yieldQuantity, items: recipe.items.map((i) => ({ quantity: i.quantity, unitCost: i.ingredient.averageCost, wasteFactorPercent: i.wasteFactorPercent })), laborCost: recipe.laborCost, packagingCost: recipe.packagingCost, indirectCost: recipe.indirectCost, indirectCostPercent: settings?.indirectCostPercent ?? 0, profitMarginPercent: product.profitMarginPercent });
        ingredientCost = b.ingredientCost;
        packagingCost = b.packagingCost;
        laborCost = b.laborCost;
        indirectCost = b.indirectCost;
        totalCost = b.totalCost;
    } await this.prisma.product.update({ where: { id: productId }, data: { ingredientCost, packagingCost, laborCost, indirectCost, totalCost } }); }
};
exports.ProductsService = ProductsService;
exports.ProductsService = ProductsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, product_cost_service_1.ProductCostService])
], ProductsService);
//# sourceMappingURL=products.service.js.map