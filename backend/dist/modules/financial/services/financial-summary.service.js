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
exports.FinancialSummaryService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
const investment_balance_service_1 = require("./investment-balance.service");
let FinancialSummaryService = class FinancialSummaryService {
    constructor(investments) {
        this.investments = investments;
    }
    summarize(input) { const revenue = (0, money_1.money)((0, money_1.toDecimal)(input.revenue)); const refunds = (0, money_1.money)((0, money_1.toDecimal)(input.refunds ?? 0)); const cardFees = (0, money_1.money)((0, money_1.toDecimal)(input.cardFees ?? 0)); const costs = (0, money_1.money)((0, money_1.toDecimal)(input.costs)); const labor = (0, money_1.money)((0, money_1.toDecimal)(input.laborCosts)); const totalRevenue = (0, money_1.money)(revenue.minus(refunds)); const profit = (0, money_1.money)(totalRevenue.minus(costs).minus(labor).minus(cardFees)); const inv = this.investments.totals(input.investments); const days = Math.max(1, input.days); const dailyAverageRevenue = (0, money_1.money)(totalRevenue.div(days)); const currentAvailableBalance = (0, money_1.money)((0, money_1.toDecimal)(input.cashBalance ?? 0).plus((0, money_1.toDecimal)(input.bankBalance ?? 0)).plus((0, money_1.toDecimal)(input.pixReceived ?? 0))); return { totalRevenue, dailyAverageRevenue, totalCosts: (0, money_1.money)(costs.plus(labor).plus(cardFees)), laborCosts: labor, profit, totalInvestments: inv.totalInvestments, repaidInvestments: inv.repaidInvestments, outstandingInvestments: inv.outstandingInvestments, currentAvailableBalance, cardFees, refunds }; }
};
exports.FinancialSummaryService = FinancialSummaryService;
exports.FinancialSummaryService = FinancialSummaryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [investment_balance_service_1.InvestmentBalanceService])
], FinancialSummaryService);
//# sourceMappingURL=financial-summary.service.js.map