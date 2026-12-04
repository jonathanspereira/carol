"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.HalfAndHalfPricingService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let HalfAndHalfPricingService = class HalfAndHalfPricingService {
    calculate(input) { const half = new money_1.Decimal('0.5'); const a = (0, money_1.toDecimal)(input.flavorA.sellingPrice); const b = (0, money_1.toDecimal)(input.flavorB.sellingPrice); const crustPrice = (0, money_1.toDecimal)(input.crustPrice ?? 0); const addonsPrice = (0, money_1.toDecimal)(input.addonsPrice ?? 0); const sellingPrice = (0, money_1.money)(a.plus(b).times(half).plus(crustPrice).plus(addonsPrice)); let productionCost = (0, money_1.toDecimal)(input.flavorA.productionCost).times(half).plus((0, money_1.toDecimal)(input.flavorB.productionCost).times(half)).plus((0, money_1.toDecimal)(input.crustCost ?? 0)).plus((0, money_1.toDecimal)(input.addonsCost ?? 0)); const sharedIngredientsCost = this.mergeSharedIngredients(input.flavorA.ingredients, input.flavorB.ingredients); productionCost = (0, money_1.money)(productionCost); const profit = (0, money_1.money)(sellingPrice.minus(productionCost)); return { sellingPrice, productionCost, sharedIngredientsCost, profit, profitMarginPercent: sellingPrice.isZero() ? new money_1.Decimal(0) : (0, money_1.money)(profit.div(sellingPrice).times(100)) }; }
    mergeSharedIngredients(a, b) { const half = new money_1.Decimal('0.5'); const merged = new Map(); const addSide = (side) => { if (!side)
        return; for (const [n, v] of Object.entries(side)) {
        const cur = merged.get(n) ?? { qty: new money_1.Decimal(0), unitCost: (0, money_1.toDecimal)(v.unitCost) };
        cur.qty = cur.qty.plus((0, money_1.toDecimal)(v.quantity).times(half));
        cur.unitCost = (0, money_1.toDecimal)(v.unitCost);
        merged.set(n, cur);
    } }; addSide(a); addSide(b); let cost = new money_1.Decimal(0); for (const v of merged.values())
        cost = cost.plus(v.qty.times(v.unitCost)); return (0, money_1.money)(cost); }
};
exports.HalfAndHalfPricingService = HalfAndHalfPricingService;
exports.HalfAndHalfPricingService = HalfAndHalfPricingService = __decorate([
    (0, common_1.Injectable)()
], HalfAndHalfPricingService);
//# sourceMappingURL=half-and-half-pricing.service.js.map