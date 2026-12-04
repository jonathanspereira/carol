"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InventoryDeductionService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let InventoryDeductionService = class InventoryDeductionService {
    computeRequiredQuantities(items, recipesByProduct, opts = {}) { const ing = new Map(); const prod = new Map(); const addRecipe = (productId, mult) => { const r = recipesByProduct.get(productId); if (!r)
        return; const y = (0, money_1.toDecimal)(r.yieldQuantity); if (y.isZero())
        return; for (const i of r.items) {
        const perUnit = (0, money_1.toDecimal)(i.quantity).times(new money_1.Decimal(1).plus((0, money_1.toDecimal)(i.wasteFactorPercent ?? 0).div(100))).div(y);
        ing.set(i.ingredientId, (ing.get(i.ingredientId) ?? new money_1.Decimal(0)).plus(perUnit.times(mult)));
    } }; for (const item of items) {
        const qty = (0, money_1.toDecimal)(item.quantity);
        if (qty.isZero())
            continue;
        if (item.halfAndHalf && item.secondFlavorProductId) {
            if (item.productId)
                addRecipe(item.productId, qty.times(new money_1.Decimal('0.5')));
            addRecipe(item.secondFlavorProductId, qty.times(new money_1.Decimal('0.5')));
        }
        else if (item.productId)
            addRecipe(item.productId, qty);
        if (item.productId && (opts.trackProductStock?.(item.productId) ?? true))
            prod.set(item.productId, (prod.get(item.productId) ?? new money_1.Decimal(0)).plus(qty));
    } return { ingredients: [...ing.entries()].map(([ingredientId, quantity]) => ({ ingredientId, quantity })), products: [...prod.entries()].map(([productId, quantity]) => ({ productId, quantity })) }; }
};
exports.InventoryDeductionService = InventoryDeductionService;
exports.InventoryDeductionService = InventoryDeductionService = __decorate([
    (0, common_1.Injectable)()
], InventoryDeductionService);
//# sourceMappingURL=inventory-deduction.service.js.map