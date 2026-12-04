"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvestmentBalanceService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let InvestmentBalanceService = class InvestmentBalanceService {
    repaid(inv) { return (0, money_1.money)((inv.repayments ?? []).reduce((a, r) => a.plus((0, money_1.toDecimal)(r.amount)), new money_1.Decimal(0))); }
    outstanding(inv) { const o = (0, money_1.money)((0, money_1.toDecimal)(inv.amount).minus(this.repaid(inv))); return o.isNegative() ? (0, money_1.money)(0) : o; }
    totals(invs) { let t = new money_1.Decimal(0); let r = new money_1.Decimal(0); for (const i of invs) {
        t = t.plus((0, money_1.toDecimal)(i.amount));
        r = r.plus(this.repaid(i));
    } t = (0, money_1.money)(t); r = (0, money_1.money)(r); return { totalInvestments: t, repaidInvestments: r, outstandingInvestments: (0, money_1.money)(t.minus(r)) }; }
};
exports.InvestmentBalanceService = InvestmentBalanceService;
exports.InvestmentBalanceService = InvestmentBalanceService = __decorate([
    (0, common_1.Injectable)()
], InvestmentBalanceService);
//# sourceMappingURL=investment-balance.service.js.map