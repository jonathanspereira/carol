import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { money } from '../../common/utils/money';
import { FinancialSummaryService } from './services/financial-summary.service';
import { InvestmentBalanceService } from './services/investment-balance.service';

class ExpenseDto { @IsString() description!: string; @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsEnum(['OPERATIONAL','PURCHASE','CARD_FEE','LABOR','TAX','OTHER']) category?: 'OPERATIONAL'|'PURCHASE'|'CARD_FEE'|'LABOR'|'TAX'|'OTHER'; @IsOptional() @IsString() occurredAt?: string; }
class InvestmentDto { @IsString() description!: string; @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsEnum(['EQUIPMENT','STOCK','RENOVATION','OTHER']) type?: 'EQUIPMENT'|'STOCK'|'RENOVATION'|'OTHER'; @IsOptional() @IsString() investedAt?: string; @IsOptional() @IsString() investedBy?: string; }
class RepaymentDto { @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsString() notes?: string; }

@ApiTags('financial')
@Controller('financial')
class FinancialController {
  constructor(private readonly prisma: PrismaService, private readonly summary: FinancialSummaryService) {}

  // ---------- summary dashboard ----------
  @Get('summary')
  @RequirePermissions('financial.view')
  async getSummary(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string; paymentMethod?: string; category?: string; productId?: string }) {
    const from = q.from ? new Date(q.from) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const to = q.to ? new Date(q.to) : new Date();
    const paidStatuses = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const;

    const paymentWhere = { companyId, status: { in: [...paidStatuses] }, createdAt: { gte: from, lte: to }, ...(q.paymentMethod ? { method: q.paymentMethod as never } : {}) };
    const [payments, refunds, expenses, investments, openCash] = await this.prisma.$transaction([
      this.prisma.payment.findMany({ where: paymentWhere, select: { amount: true, feeAmount: true } }),
      this.prisma.refund.findMany({ where: { companyId, createdAt: { gte: from, lte: to } }, select: { amount: true } }),
      this.prisma.expense.findMany({ where: { companyId, occurredAt: { gte: from, lte: to } }, select: { amount: true, category: true } }),
      this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true } }),
      this.prisma.cashSession.aggregate({ where: { companyId, status: 'CLOSED', closedAt: { gte: from, lte: to } }, _sum: { actualClosingBalance: true } })
    ]);

    const revenue = payments.reduce((a, p) => a + Number(p.amount), 0);
    const cardFees = payments.reduce((a, p) => a + Number(p.feeAmount), 0);
    const refundsTotal = refunds.reduce((a, r) => a + Number(r.amount), 0);
    const costs = expenses.filter((e) => e.category !== 'LABOR').reduce((a, e) => a + Number(e.amount), 0);
    const laborCosts = expenses.filter((e) => e.category === 'LABOR').reduce((a, e) => a + Number(e.amount), 0);
    const days = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 86400000));

    // current available balance: physical cash + bank + PIX classified assets minus expenses
    const cashClosed = Number(openCash._sum.actualClosingBalance ?? 0);
    const allPayments = await this.prisma.payment.aggregate({ where: { companyId, status: { in: [...paidStatuses] } }, _sum: { amount: true, feeAmount: true } });
    const allRefunds = await this.prisma.refund.aggregate({ where: { companyId }, _sum: { amount: true } });
    const allExpenses = await this.prisma.expense.aggregate({ where: { companyId }, _sum: { amount: true } });
    const available = Number(allPayments._sum.amount ?? 0) - Number(allPayments._sum.feeAmount ?? 0) - Number(allRefunds._sum.amount ?? 0) - Number(allExpenses._sum.amount ?? 0);

    const result = this.summary.summarize({
      revenue: money(revenue), costs: money(costs), laborCosts: money(laborCosts), cardFees: money(cardFees), refunds: money(refundsTotal), days,
      investments: investments.map((i) => ({ amount: i.amount, repayments: i.repayments.map((r) => ({ amount: r.amount })) })),
      cashBalance: money(cashClosed), bankBalance: 0, pixReceived: 0
    });
    return { ...result, currentAvailableBalance: money(available), period: { from, to } };
  }

  // ---------- expenses ----------
  @Get('expenses')
  @RequirePermissions('financial.view')
  expenses(@CurrentTenant() companyId: string) { return this.prisma.expense.findMany({ where: { companyId }, orderBy: { occurredAt: 'desc' }, take: 200 }); }

  @Post('expenses')
  @RequirePermissions('expenses.manage')
  async addExpense(@CurrentTenant() companyId: string, @Body() dto: ExpenseDto) {
    const exp = await this.prisma.expense.create({ data: { companyId, description: dto.description, amount: money(dto.amount), category: dto.category ?? 'OPERATIONAL', occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date() } });
    // expenses are NOT revenue; recorded as financial expense. Equipment => investment (see investments), not ordinary expense.
    await this.prisma.financialTransaction.create({ data: { companyId, type: 'EXPENSE', category: dto.category ?? 'OPERATIONAL', amount: money(dto.amount), referenceType: 'EXPENSE', referenceId: exp.id, description: dto.description } });
    return exp;
  }

  @Delete('expenses/:id')
  @RequirePermissions('expenses.manage')
  async removeExpense(@CurrentTenant() companyId: string, @Param('id') id: string) { await this.prisma.expense.deleteMany({ where: { id, companyId } }); return { id, deleted: true }; }

  // ---------- investments ----------
  @Get('investments')
  @RequirePermissions('financial.view')
  async investments(@CurrentTenant() companyId: string) {
    const inv = await this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true }, orderBy: { investedAt: 'desc' } });
    const balance = new InvestmentBalanceService();
    return { items: inv.map((i) => ({ ...i, repaid: balance.repaid(i), outstanding: balance.outstanding(i) })), totals: balance.totals(inv) };
  }

  @Post('investments')
  @RequirePermissions('investments.manage')
  async addInvestment(@CurrentTenant() companyId: string, @Body() dto: InvestmentDto) {
    const inv = await this.prisma.investment.create({ data: { companyId, description: dto.description, amount: money(dto.amount), type: dto.type ?? 'OTHER', investedAt: dto.investedAt ? new Date(dto.investedAt) : new Date(), investedBy: dto.investedBy } });
    // investment is NOT an ordinary operating expense
    await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT', category: dto.type ?? 'OTHER', amount: money(dto.amount), referenceType: 'INVESTMENT', referenceId: inv.id, description: dto.description } });
    return inv;
  }

  @Patch('investments/:id/repayments')
  @RequirePermissions('investments.manage')
  async addRepayment(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: RepaymentDto) {
    const inv = await this.prisma.investment.findFirstOrThrow({ where: { id, companyId } });
    const r = await this.prisma.investmentRepayment.create({ data: { companyId, investmentId: id, amount: money(dto.amount), notes: dto.notes } });
    await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT_REPAYMENT', category: inv.type, amount: money(dto.amount), referenceType: 'INVESTMENT_REPAYMENT', referenceId: r.id, description: `Reembolso: ${inv.description}` } });
    return r;
  }
}

@Module({ controllers: [FinancialController], providers: [FinancialSummaryService, InvestmentBalanceService] })
export class FinancialModule {}
