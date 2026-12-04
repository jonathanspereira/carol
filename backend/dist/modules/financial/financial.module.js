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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FinancialModule = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const prisma_service_1 = require("../../database/prisma.service");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const money_1 = require("../../common/utils/money");
const financial_summary_service_1 = require("./services/financial-summary.service");
const investment_balance_service_1 = require("./services/investment-balance.service");
class ExpenseDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ExpenseDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], ExpenseDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['OPERATIONAL', 'PURCHASE', 'CARD_FEE', 'LABOR', 'TAX', 'OTHER']),
    __metadata("design:type", String)
], ExpenseDto.prototype, "category", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ExpenseDto.prototype, "occurredAt", void 0);
class InvestmentDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], InvestmentDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], InvestmentDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsEnum)(['EQUIPMENT', 'STOCK', 'RENOVATION', 'OTHER']),
    __metadata("design:type", String)
], InvestmentDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], InvestmentDto.prototype, "investedAt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], InvestmentDto.prototype, "investedBy", void 0);
class RepaymentDto {
}
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_transformer_1.Type)(() => Number),
    __metadata("design:type", Number)
], RepaymentDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], RepaymentDto.prototype, "notes", void 0);
let FinancialController = class FinancialController {
    constructor(prisma, summary) {
        this.prisma = prisma;
        this.summary = summary;
    }
    async getSummary(companyId, q) {
        const from = q.from ? new Date(q.from) : new Date(Date.now() - 30 * 86400000);
        const to = q.to ? new Date(q.to) : new Date();
        const paid = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'];
        const pw = { companyId, status: { in: [...paid] }, createdAt: { gte: from, lte: to }, ...(q.paymentMethod ? { method: q.paymentMethod } : {}) };
        const [payments, refunds, expenses, investments, allPayments, allRefunds, allExpenses] = await this.prisma.$transaction([this.prisma.payment.findMany({ where: pw, select: { amount: true, feeAmount: true } }), this.prisma.refund.findMany({ where: { companyId, createdAt: { gte: from, lte: to } }, select: { amount: true } }), this.prisma.expense.findMany({ where: { companyId, occurredAt: { gte: from, lte: to } }, select: { amount: true, category: true } }), this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true } }), this.prisma.payment.aggregate({ where: { companyId, status: { in: [...paid] } }, _sum: { amount: true, feeAmount: true } }), this.prisma.refund.aggregate({ where: { companyId }, _sum: { amount: true } }), this.prisma.expense.aggregate({ where: { companyId }, _sum: { amount: true } })]);
        const revenue = payments.reduce((a, p) => a + Number(p.amount), 0);
        const cardFees = payments.reduce((a, p) => a + Number(p.feeAmount), 0);
        const refundsTotal = refunds.reduce((a, r) => a + Number(r.amount), 0);
        const costs = expenses.filter((e) => e.category !== 'LABOR').reduce((a, e) => a + Number(e.amount), 0);
        const laborCosts = expenses.filter((e) => e.category === 'LABOR').reduce((a, e) => a + Number(e.amount), 0);
        const days = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 86400000));
        const available = Number(allPayments._sum.amount ?? 0) - Number(allPayments._sum.feeAmount ?? 0) - Number(allRefunds._sum.amount ?? 0) - Number(allExpenses._sum.amount ?? 0);
        const result = this.summary.summarize({ revenue: (0, money_1.money)(revenue), costs: (0, money_1.money)(costs), laborCosts: (0, money_1.money)(laborCosts), cardFees: (0, money_1.money)(cardFees), refunds: (0, money_1.money)(refundsTotal), days, investments: investments.map((i) => ({ amount: i.amount, repayments: i.repayments.map((r) => ({ amount: r.amount })) })), cashBalance: 0, bankBalance: 0, pixReceived: 0 });
        return { ...result, currentAvailableBalance: (0, money_1.money)(available), period: { from, to } };
    }
    expenses(companyId) { return this.prisma.expense.findMany({ where: { companyId }, orderBy: { occurredAt: 'desc' }, take: 200 }); }
    async addExpense(companyId, dto) { const exp = await this.prisma.expense.create({ data: { companyId, description: dto.description, amount: (0, money_1.money)(dto.amount), category: dto.category ?? 'OPERATIONAL', occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date() } }); await this.prisma.financialTransaction.create({ data: { companyId, type: 'EXPENSE', category: dto.category ?? 'OPERATIONAL', amount: (0, money_1.money)(dto.amount), referenceType: 'EXPENSE', referenceId: exp.id, description: dto.description } }); return exp; }
    async removeExpense(companyId, id) { await this.prisma.expense.deleteMany({ where: { id, companyId } }); return { id, deleted: true }; }
    async investments(companyId) { const inv = await this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true }, orderBy: { investedAt: 'desc' } }); const balance = new investment_balance_service_1.InvestmentBalanceService(); return { items: inv.map((i) => ({ ...i, repaid: balance.repaid(i), outstanding: balance.outstanding(i) })), totals: balance.totals(inv) }; }
    async addInvestment(companyId, dto) { const inv = await this.prisma.investment.create({ data: { companyId, description: dto.description, amount: (0, money_1.money)(dto.amount), type: dto.type ?? 'OTHER', investedAt: dto.investedAt ? new Date(dto.investedAt) : new Date(), investedBy: dto.investedBy } }); await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT', category: dto.type ?? 'OTHER', amount: (0, money_1.money)(dto.amount), referenceType: 'INVESTMENT', referenceId: inv.id, description: dto.description } }); return inv; }
    async addRepayment(companyId, id, dto) { const inv = await this.prisma.investment.findFirstOrThrow({ where: { id, companyId } }); const r = await this.prisma.investmentRepayment.create({ data: { companyId, investmentId: id, amount: (0, money_1.money)(dto.amount), notes: dto.notes } }); await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT_REPAYMENT', category: inv.type, amount: (0, money_1.money)(dto.amount), referenceType: 'INVESTMENT_REPAYMENT', referenceId: r.id, description: `Reembolso: ${inv.description}` } }); return r; }
};
__decorate([
    (0, common_1.Get)('summary'),
    (0, permissions_decorator_1.RequirePermissions)('financial.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "getSummary", null);
__decorate([
    (0, common_1.Get)('expenses'),
    (0, permissions_decorator_1.RequirePermissions)('financial.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], FinancialController.prototype, "expenses", null);
__decorate([
    (0, common_1.Post)('expenses'),
    (0, permissions_decorator_1.RequirePermissions)('expenses.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, ExpenseDto]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "addExpense", null);
__decorate([
    (0, common_1.Delete)('expenses/:id'),
    (0, permissions_decorator_1.RequirePermissions)('expenses.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "removeExpense", null);
__decorate([
    (0, common_1.Get)('investments'),
    (0, permissions_decorator_1.RequirePermissions)('financial.view'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "investments", null);
__decorate([
    (0, common_1.Post)('investments'),
    (0, permissions_decorator_1.RequirePermissions)('investments.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, InvestmentDto]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "addInvestment", null);
__decorate([
    (0, common_1.Patch)('investments/:id/repayments'),
    (0, permissions_decorator_1.RequirePermissions)('investments.manage'),
    __param(0, (0, current_user_decorator_1.CurrentTenant)()),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, RepaymentDto]),
    __metadata("design:returntype", Promise)
], FinancialController.prototype, "addRepayment", null);
FinancialController = __decorate([
    (0, swagger_1.ApiTags)('financial'),
    (0, common_1.Controller)('financial'),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, financial_summary_service_1.FinancialSummaryService])
], FinancialController);
let FinancialModule = class FinancialModule {
};
exports.FinancialModule = FinancialModule;
exports.FinancialModule = FinancialModule = __decorate([
    (0, common_1.Module)({ controllers: [FinancialController], providers: [financial_summary_service_1.FinancialSummaryService, investment_balance_service_1.InvestmentBalanceService] })
], FinancialModule);
//# sourceMappingURL=financial.module.js.map