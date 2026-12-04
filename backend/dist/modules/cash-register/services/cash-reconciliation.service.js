"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CashReconciliationService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let CashReconciliationService = class CashReconciliationService {
    reconcile(openingBalance, movements, actualClosingBalance) { let cashSales = new money_1.Decimal(0); let cashRefunds = new money_1.Decimal(0); let deposits = new money_1.Decimal(0); let withdrawals = new money_1.Decimal(0); let adjustments = new money_1.Decimal(0); for (const m of movements) {
        const a = (0, money_1.toDecimal)(m.amount);
        switch (m.type) {
            case 'CASH_SALE':
                cashSales = cashSales.plus(a);
                break;
            case 'CASH_REFUND':
                cashRefunds = cashRefunds.plus(a.abs());
                break;
            case 'DEPOSIT':
                deposits = deposits.plus(a);
                break;
            case 'WITHDRAWAL':
                withdrawals = withdrawals.plus(a.abs());
                break;
            case 'ADJUSTMENT':
                adjustments = adjustments.plus(a);
                break;
            default: break;
        }
    } const opening = (0, money_1.money)((0, money_1.toDecimal)(openingBalance)); const expected = (0, money_1.money)(opening.plus(cashSales).plus(deposits).minus(withdrawals).plus(adjustments).minus(cashRefunds)); const actual = (0, money_1.money)((0, money_1.toDecimal)(actualClosingBalance)); const difference = (0, money_1.money)(actual.minus(expected)); return { openingBalance: opening, cashSales: (0, money_1.money)(cashSales), cashRefunds: (0, money_1.money)(cashRefunds), deposits: (0, money_1.money)(deposits), withdrawals: (0, money_1.money)(withdrawals), adjustments: (0, money_1.money)(adjustments), expectedClosingBalance: expected, actualClosingBalance: actual, difference, isBalanced: difference.isZero() }; }
};
exports.CashReconciliationService = CashReconciliationService;
exports.CashReconciliationService = CashReconciliationService = __decorate([
    (0, common_1.Injectable)()
], CashReconciliationService);
//# sourceMappingURL=cash-reconciliation.service.js.map