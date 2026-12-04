"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentCalculationService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let PaymentCalculationService = class PaymentCalculationService {
    netReceived(payments) { let t = new money_1.Decimal(0); for (const p of payments)
        t = t.plus((0, money_1.toDecimal)(p.amount).minus((0, money_1.toDecimal)(p.feeAmount ?? 0))); return (0, money_1.money)(t); }
    totalRefunded(payments) { return (0, money_1.money)(payments.reduce((a, p) => a.plus((0, money_1.toDecimal)(p.refunded ?? 0)), new money_1.Decimal(0))); }
    computeStatus(totalDue, netReceived, totalRefunded = 0) { const due = (0, money_1.money)((0, money_1.toDecimal)(totalDue)); const rec = (0, money_1.money)((0, money_1.toDecimal)(netReceived)); const ref = (0, money_1.money)((0, money_1.toDecimal)(totalRefunded)); if (ref.gt(0)) {
        if (ref.gte(rec))
            return 'REFUNDED';
        return 'PARTIALLY_REFUNDED';
    } if (due.isZero())
        return 'PAID'; if (rec.isZero())
        return 'PENDING'; if (rec.gte(due))
        return 'PAID'; return 'PARTIALLY_PAID'; }
    amountRemaining(totalDue, netReceived, totalRefunded = 0) { const r = (0, money_1.money)((0, money_1.toDecimal)(totalDue).minus((0, money_1.toDecimal)(netReceived)).plus((0, money_1.toDecimal)(totalRefunded))); return r.isNegative() ? (0, money_1.money)(0) : r; }
    assertPaymentAllowed(totalDue, netReceived, amount, allowOverpay = false) { const a = (0, money_1.toDecimal)(amount); if (a.lte(0))
        throw new common_1.BadRequestException('Payment amount must be greater than zero'); if (!allowOverpay) {
        const rem = this.amountRemaining(totalDue, netReceived);
        if (a.gt(rem.plus(new money_1.Decimal('0.01'))))
            throw new common_1.BadRequestException(`Payment exceeds remaining balance (${rem.toFixed(2)})`);
    } }
};
exports.PaymentCalculationService = PaymentCalculationService;
exports.PaymentCalculationService = PaymentCalculationService = __decorate([
    (0, common_1.Injectable)()
], PaymentCalculationService);
//# sourceMappingURL=payment-calculation.service.js.map