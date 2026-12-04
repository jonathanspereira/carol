"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductCostService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let ProductCostService = class ProductCostService {
    computeIngredientCost(input) { const y = (0, money_1.toDecimal)(input.yieldQuantity); if (y.isZero())
        throw new Error('yieldQuantity must be > 0'); let total = new money_1.Decimal(0); for (const i of input.items) {
        const eff = (0, money_1.toDecimal)(i.quantity).times(new money_1.Decimal(1).plus((0, money_1.toDecimal)(i.wasteFactorPercent ?? 0).div(100)));
        total = total.plus(eff.times((0, money_1.toDecimal)(i.unitCost)));
    } return total.div(y); }
    computeCostBreakdown(input) { const ingredientCost = this.computeIngredientCost(input); const packagingCost = (0, money_1.toDecimal)(input.packagingCost ?? 0); const laborCost = (0, money_1.toDecimal)(input.laborCost ?? 0); const fixedCost = (0, money_1.toDecimal)(input.fixedCostAllocation ?? 0); const explicitIndirect = (0, money_1.toDecimal)(input.indirectCost ?? 0); const base = ingredientCost.plus(laborCost).plus(packagingCost); const indirectCost = explicitIndirect.plus(base.times((0, money_1.toDecimal)(input.indirectCostPercent ?? 0).div(100))); const totalCost = ingredientCost.plus(packagingCost).plus(laborCost).plus(indirectCost).plus(fixedCost); const margin = (0, money_1.toDecimal)(input.profitMarginPercent ?? 0); let suggestedSalePrice = new money_1.Decimal(0); if (margin.isZero())
        suggestedSalePrice = (0, money_1.money)(totalCost);
    else if (margin.gte(100))
        suggestedSalePrice = (0, money_1.money)(totalCost.times(1 + margin.div(100).toNumber()));
    else
        suggestedSalePrice = (0, money_1.money)(totalCost.div(new money_1.Decimal(1).minus(margin.div(100)))); return { ingredientCost, packagingCost, laborCost, indirectCost, fixedCost, totalCost, profitMarginPercent: margin, suggestedSalePrice }; }
    convertToBaseUnit(q, factor) { return (0, money_1.toDecimal)(q).times((0, money_1.toDecimal)(factor)); }
};
exports.ProductCostService = ProductCostService;
exports.ProductCostService = ProductCostService = __decorate([
    (0, common_1.Injectable)()
], ProductCostService);
//# sourceMappingURL=product-cost.service.js.map