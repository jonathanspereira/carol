"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ComboPricingService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let ComboPricingService = class ComboPricingService {
    calculate(items, opts = {}) { const includeOptional = opts.includeOptional ?? false; let individualSaleTotal = new money_1.Decimal(0); let totalCost = new money_1.Decimal(0); for (const it of items) {
        if (it.optional && !includeOptional)
            continue;
        const q = (0, money_1.toDecimal)(it.quantity);
        individualSaleTotal = individualSaleTotal.plus((0, money_1.toDecimal)(it.unitPrice).times(q));
        totalCost = totalCost.plus((0, money_1.toDecimal)(it.unitCost).times(q));
    } individualSaleTotal = (0, money_1.money)(individualSaleTotal); totalCost = (0, money_1.money)(totalCost); const dp = (0, money_1.toDecimal)(opts.discountPercent ?? 0); let comboPrice; if (opts.comboPrice != null)
        comboPrice = (0, money_1.money)((0, money_1.toDecimal)(opts.comboPrice));
    else
        comboPrice = (0, money_1.money)(individualSaleTotal.times(new money_1.Decimal(1).minus(dp.div(100)))); const discount = (0, money_1.money)(individualSaleTotal.minus(comboPrice)); const profit = (0, money_1.money)(comboPrice.minus(totalCost)); return { individualSaleTotal, comboPrice, totalCost, discount, profit, profitMarginPercent: comboPrice.isZero() ? new money_1.Decimal(0) : (0, money_1.money)(profit.div(comboPrice).times(100)) }; }
};
exports.ComboPricingService = ComboPricingService;
exports.ComboPricingService = ComboPricingService = __decorate([
    (0, common_1.Injectable)()
], ComboPricingService);
//# sourceMappingURL=combo-pricing.service.js.map