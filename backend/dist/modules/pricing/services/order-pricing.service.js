"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderPricingService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let OrderPricingService = class OrderPricingService {
    computeLineTotal(input) {
        const gross = (0, money_1.money)((0, money_1.toDecimal)(input.unitPrice).times((0, money_1.toDecimal)(input.quantity)));
        const rawDiscount = (0, money_1.toDecimal)(input.discount ?? 0);
        let discount = rawDiscount;
        if (input.discountType === 'PERCENT')
            discount = (0, money_1.money)(gross.times(rawDiscount.div(100)));
        else
            discount = (0, money_1.money)(rawDiscount);
        if (discount.gt(gross))
            discount = gross;
        const additions = (0, money_1.toDecimal)(input.additions ?? 0);
        let lineTotal = (0, money_1.money)(gross.minus(discount).plus(additions));
        if (lineTotal.isNegative())
            lineTotal = (0, money_1.money)(0);
        return { lineTotal, gross, discount, additions };
    }
    computeOrderTotals(lines, opts = {}) { let subtotal = new money_1.Decimal(0); let ld = new money_1.Decimal(0); let at = new money_1.Decimal(0); for (const l of lines) {
        const r = this.computeLineTotal(l);
        subtotal = subtotal.plus(r.gross);
        ld = ld.plus(r.discount);
        at = at.plus(r.additions);
    } const deliveryFee = (0, money_1.money)((0, money_1.toDecimal)(opts.deliveryFee ?? 0)); const orderDiscountRaw = (0, money_1.toDecimal)(opts.orderDiscount ?? 0); const orderDiscount = opts.orderDiscountType === 'PERCENT' ? (0, money_1.money)(subtotal.times(orderDiscountRaw.div(100))) : (0, money_1.money)(orderDiscountRaw); const discountTotal = (0, money_1.money)(ld.plus(orderDiscount)); let total = (0, money_1.money)(subtotal.minus(discountTotal).plus(at).plus(deliveryFee)); if (total.isNegative())
        total = (0, money_1.money)(0); return { subtotal: (0, money_1.money)(subtotal), discountTotal, additionsTotal: (0, money_1.money)(at), deliveryFee, total }; }
    computeProfit(total, costTotal) { const t = (0, money_1.toDecimal)(total); const p = (0, money_1.money)(t.minus((0, money_1.toDecimal)(costTotal))); return { profit: p, marginPercent: t.isZero() ? new money_1.Decimal(0) : (0, money_1.money)(p.div(t).times(100)) }; }
};
exports.OrderPricingService = OrderPricingService;
exports.OrderPricingService = OrderPricingService = __decorate([
    (0, common_1.Injectable)()
], OrderPricingService);
//# sourceMappingURL=order-pricing.service.js.map