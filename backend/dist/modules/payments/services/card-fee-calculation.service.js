"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CardFeeCalculationService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
let CardFeeCalculationService = class CardFeeCalculationService {
    calculate(grossAmount, rule) { const gross = (0, money_1.money)((0, money_1.toDecimal)(grossAmount)); if (!rule || !rule.active)
        return { grossAmount: gross, feeAmount: (0, money_1.money)(0), netAmount: gross, percentageFeeApplied: (0, money_1.money)(0), fixedFeeApplied: (0, money_1.money)(0), ruleMatched: false }; const pp = (0, money_1.money)(gross.times((0, money_1.toDecimal)(rule.percentageFee).div(100))); const fp = (0, money_1.money)((0, money_1.toDecimal)(rule.fixedFee)); let fee = (0, money_1.money)(pp.plus(fp)); if (fee.gt(gross))
        fee = gross; return { grossAmount: gross, feeAmount: fee, netAmount: (0, money_1.money)(gross.minus(fee)), percentageFeeApplied: pp, fixedFeeApplied: fp, ruleMatched: true }; }
    matchRule(rules, method, cardType, installments) { const a = rules.filter((r) => r.active && r.method === method); return a.find((r) => r.cardType === cardType && r.installments === installments) ?? a.find((r) => r.cardType === cardType && r.installments <= installments) ?? a.find((r) => r.cardType === cardType) ?? null; }
};
exports.CardFeeCalculationService = CardFeeCalculationService;
exports.CardFeeCalculationService = CardFeeCalculationService = __decorate([
    (0, common_1.Injectable)()
], CardFeeCalculationService);
//# sourceMappingURL=card-fee-calculation.service.js.map