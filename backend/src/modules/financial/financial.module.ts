import { BadRequestException, Body, Controller, Delete, Get, Module, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'; import { ApiTags } from '@nestjs/swagger'; import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator'; import { Type } from 'class-transformer'; import { PrismaService } from '../../database/prisma.service'; import { CurrentTenant } from '../../common/decorators/current-user.decorator'; import { RequirePermissions } from '../../common/decorators/permissions.decorator'; import { money } from '../../common/utils/money'; import { AccountClassification, PaymentMethod } from '@prisma/client';
import { resolveDateRange, DEFAULT_TIMEZONE } from '../../common/utils/date-range'; import { FinancialSummaryService } from './services/financial-summary.service'; import { InvestmentBalanceService } from './services/investment-balance.service';
class CreateEntryDto { @IsEnum(['INCOME','EXPENSE','RECEIVABLE','PAYABLE']) type!: 'INCOME'|'EXPENSE'|'RECEIVABLE'|'PAYABLE'; @IsString() description!: string; @IsNumber() @Type(()=>Number) amount!: number; @IsOptional() @IsString() partyName?: string; @IsOptional() @IsString() dueDate?: string; @IsOptional() @IsString() occurredAt?: string; @IsOptional() @IsEnum(PaymentMethod) paymentMethod?: PaymentMethod; @IsOptional() @IsEnum(AccountClassification) account?: AccountClassification; }
class SettleEntryDto { @IsNumber() @Type(()=>Number) amount!: number; @IsEnum(PaymentMethod) paymentMethod!: PaymentMethod; @IsOptional() @IsEnum(AccountClassification) account?: AccountClassification; @IsOptional() @IsString() settledAt?: string; }
class ExpenseDto { @IsString() description!: string; @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsEnum(['OPERATIONAL','PURCHASE','CARD_FEE','LABOR','TAX','OTHER']) category?: 'OPERATIONAL'|'PURCHASE'|'CARD_FEE'|'LABOR'|'TAX'|'OTHER'; @IsOptional() @IsEnum(AccountClassification) account?: AccountClassification; @IsOptional() @IsEnum(PaymentMethod) paymentMethod?: PaymentMethod; @IsOptional() @IsString() occurredAt?: string; }
class InvestmentDto { @IsString() description!: string; @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsEnum(['EQUIPMENT','STOCK','RENOVATION','OTHER']) type?: 'EQUIPMENT'|'STOCK'|'RENOVATION'|'OTHER'; @IsOptional() @IsString() investedAt?: string; @IsOptional() @IsString() investedBy?: string; }
class RepaymentDto { @IsNumber() @Type(() => Number) amount!: number; @IsOptional() @IsString() notes?: string; }
@ApiTags('financial') @Controller('financial') class FinancialController { constructor(private readonly prisma: PrismaService, private readonly summary: FinancialSummaryService) {}
  @Get('summary') @RequirePermissions('financial.view') async getSummary(@CurrentTenant() companyId: string, @Query() q: { from?: string; to?: string; paymentMethod?: string }) { const tzRow = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } }); const resolved = resolveDateRange({ from: q.from, to: q.to, timezone: tzRow?.timezone || DEFAULT_TIMEZONE }); const from = resolved.start; const to = resolved.end; const paid = ['PAID','PARTIALLY_REFUNDED','REFUNDED'] as const; const pw = { companyId, status: { in: [...paid] }, order: { createdAt: { gte: from, lt: to }, status: { not: 'CANCELLED' as const } }, ...(q.paymentMethod ? { method: q.paymentMethod as never } : {}) };
    const [payments, refunds, expenses, investments, allPayments, allRefunds, allExpenses, manualRevenues, allManualRevenues] = await this.prisma.$transaction([this.prisma.payment.findMany({ where: pw, select: { amount: true, feeAmount: true } }), this.prisma.refund.findMany({ where: { companyId, createdAt: { gte: from, lt: to } }, select: { amount: true } }), this.prisma.expense.findMany({ where: { companyId, occurredAt: { gte: from, lt: to } }, select: { amount: true, category: true } }), this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true } }), this.prisma.payment.findMany({ where: { companyId, status: { in: [...paid] } }, select: { method: true, netAmount: true } }), this.prisma.refund.findMany({ where: { companyId }, select: { method: true, amount: true } }), this.prisma.expense.findMany({ where: { companyId, category: { not: 'CARD_FEE' } }, select: { amount: true, account: true } }), this.prisma.financialTransaction.findMany({ where: { companyId, type: 'REVENUE', referenceType: { in: ['FINANCIAL_ENTRY','FINANCIAL_ENTRY_SETTLEMENT'] }, occurredAt: { gte: from, lt: to } }, select: { amount: true } }), this.prisma.financialTransaction.findMany({ where: { companyId, type: 'REVENUE', referenceType: { in: ['FINANCIAL_ENTRY','FINANCIAL_ENTRY_SETTLEMENT'] } }, select: { amount: true, account: true } })]);
    const revenue = payments.reduce((a, p) => a + Number(p.amount), 0) + manualRevenues.reduce((a, r) => a + Number(r.amount), 0); const cardFees = payments.reduce((a, p) => a + Number(p.feeAmount), 0); const refundsTotal = refunds.reduce((a, r) => a + Number(r.amount), 0); const costs = expenses.filter((e) => e.category !== 'LABOR' && e.category !== 'CARD_FEE').reduce((a, e) => a + Number(e.amount), 0); const laborCosts = expenses.filter((e) => e.category === 'LABOR').reduce((a, e) => a + Number(e.amount), 0); const days = Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 86400000));
    const accountBalances = new Map<string, number>([['CASH', 0], ['BANK', 0], ['BANCO_INTER', 0], ['MERCADO_PAGO', 0], ['PIX', 0], ['CREDIT_CARD', 0], ['DEBIT_CARD', 0]]);
    const accountForMethod = (method: string) => method === 'CASH' ? 'CASH' : method === 'PIX' ? 'PIX' : method === 'CREDIT_CARD' ? 'CREDIT_CARD' : method === 'DEBIT_CARD' ? 'DEBIT_CARD' : 'BANK';
    for (const payment of allPayments) {
      const account = accountForMethod(payment.method);
      accountBalances.set(account, (accountBalances.get(account) ?? 0) + Number(payment.netAmount));
    }
    for (const income of allManualRevenues) { const account = income.account === 'NONE' || income.account === 'EXTERNAL' ? 'BANK' : income.account; accountBalances.set(account, (accountBalances.get(account) ?? 0) + Number(income.amount)); }
    for (const refund of allRefunds) {
      const account = accountForMethod(refund.method);
      accountBalances.set(account, (accountBalances.get(account) ?? 0) - Number(refund.amount));
    }
    for (const expense of allExpenses) {
      const account = expense.account === 'NONE' || expense.account === 'EXTERNAL' ? 'BANK' : expense.account;
      accountBalances.set(account, (accountBalances.get(account) ?? 0) - Number(expense.amount));
    }
    const cashBalance = money(accountBalances.get('CASH') ?? 0);
    const bankBalance = money((accountBalances.get('BANK') ?? 0) + (accountBalances.get('BANCO_INTER') ?? 0) + (accountBalances.get('MERCADO_PAGO') ?? 0) + (accountBalances.get('CREDIT_CARD') ?? 0) + (accountBalances.get('DEBIT_CARD') ?? 0));
    const pixReceived = money(accountBalances.get('PIX') ?? 0);
    const available = money(cashBalance.plus(bankBalance).plus(pixReceived));
    const result = this.summary.summarize({ revenue: money(revenue), costs: money(costs), laborCosts: money(laborCosts), cardFees: money(cardFees), refunds: money(refundsTotal), days, investments: investments.map((i) => ({ amount: i.amount, repayments: i.repayments.map((r) => ({ amount: r.amount })) })), cashBalance, bankBalance, pixReceived });
    return { ...result, cashBalance, bankBalance, pixReceived, currentAvailableBalance: available, period: { from, to } }; }
  @Get('expenses') @RequirePermissions('financial.view') expenses(@CurrentTenant() companyId: string) { return this.prisma.expense.findMany({ where: { companyId }, orderBy: { occurredAt: 'desc' }, take: 200 }); }
  @Post('expenses') @RequirePermissions('expenses.manage') async addExpense(@CurrentTenant() companyId: string, @Body() dto: ExpenseDto) { return this.prisma.$transaction(async (tx) => { const exp = await tx.expense.create({ data: { companyId, description: dto.description, amount: money(dto.amount), category: dto.category ?? 'OPERATIONAL', account: dto.account ?? (dto.paymentMethod === 'CASH' ? 'CASH' : dto.paymentMethod === 'PIX' ? 'PIX' : dto.paymentMethod === 'CREDIT_CARD' ? 'CREDIT_CARD' : dto.paymentMethod === 'DEBIT_CARD' ? 'DEBIT_CARD' : 'BANK'), paymentMethod: dto.paymentMethod, occurredAt: dto.occurredAt ? new Date(dto.occurredAt) : new Date() } }); await tx.financialTransaction.create({ data: { companyId, type: 'EXPENSE', category: dto.category ?? 'OPERATIONAL', amount: money(dto.amount), account: exp.account, referenceType: 'EXPENSE', referenceId: exp.id, description: dto.description } }); return exp; }); }
  @Delete('expenses/:id') @RequirePermissions('expenses.manage') async removeExpense(@CurrentTenant() companyId: string, @Param('id') id: string) { return this.prisma.$transaction(async (tx) => { const expense = await tx.expense.findFirst({ where: { id, companyId } }); if (!expense) return { id, deleted: false }; await tx.financialTransaction.deleteMany({ where: { companyId, referenceType: 'EXPENSE', referenceId: id } }); await tx.expense.delete({ where: { id } }); return { id, deleted: true }; }); }
  @Get('investments') @RequirePermissions('financial.view') async investments(@CurrentTenant() companyId: string) { const inv = await this.prisma.investment.findMany({ where: { companyId }, include: { repayments: true }, orderBy: { investedAt: 'desc' } }); const balance = new InvestmentBalanceService(); return { items: inv.map((i) => ({ ...i, repaid: balance.repaid(i), outstanding: balance.outstanding(i) })), totals: balance.totals(inv) }; }
  @Post('investments') @RequirePermissions('investments.manage') async addInvestment(@CurrentTenant() companyId: string, @Body() dto: InvestmentDto) { const inv = await this.prisma.investment.create({ data: { companyId, description: dto.description, amount: money(dto.amount), type: dto.type ?? 'OTHER', investedAt: dto.investedAt ? new Date(dto.investedAt) : new Date(), investedBy: dto.investedBy } }); await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT', category: dto.type ?? 'OTHER', amount: money(dto.amount), referenceType: 'INVESTMENT', referenceId: inv.id, description: dto.description } }); return inv; }
  @Patch('investments/:id/repayments') @RequirePermissions('investments.manage') async addRepayment(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: RepaymentDto) { const inv = await this.prisma.investment.findFirstOrThrow({ where: { id, companyId } }); const r = await this.prisma.investmentRepayment.create({ data: { companyId, investmentId: id, amount: money(dto.amount), notes: dto.notes } }); await this.prisma.financialTransaction.create({ data: { companyId, type: 'INVESTMENT_REPAYMENT', category: inv.type, amount: money(dto.amount), referenceType: 'INVESTMENT_REPAYMENT', referenceId: r.id, description: `Reembolso: ${inv.description}` } }); return r; }


  @Get('daily-summary') @RequirePermissions('financial.view') async getDailySummary(@CurrentTenant() companyId: string, @Query() q: { date?: string }) {
    const settings = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } });
    const date = q.date || new Date().toISOString().slice(0, 10);
    const range = resolveDateRange({ from: date, to: date, timezone: settings?.timezone || DEFAULT_TIMEZONE });
    const from = range.start;
    const to = range.end;
    const paid = ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] as const;
    const [payments, refunds, expenses, manualRevenues, receivableSettlements, payableSettlements] = await Promise.all([
      this.prisma.payment.findMany({ where: { companyId, status: { in: [...paid] }, createdAt: { lt: to } }, select: { amount: true, netAmount: true, method: true, createdAt: true } }),
      this.prisma.refund.findMany({ where: { companyId, createdAt: { lt: to } }, select: { amount: true, method: true, createdAt: true } }),
      this.prisma.expense.findMany({ where: { companyId, occurredAt: { lt: to } }, select: { amount: true, account: true, category: true, occurredAt: true } }),
      this.prisma.financialTransaction.findMany({ where: { companyId, type: 'REVENUE', referenceType: { in: ['FINANCIAL_ENTRY', 'FINANCIAL_ENTRY_SETTLEMENT'] }, occurredAt: { lt: to } }, select: { amount: true, account: true, occurredAt: true } }),
      this.prisma.financialEntrySettlement.findMany({ where: { companyId, settledAt: { lt: to }, entry: { type: 'RECEIVABLE' } }, select: { amount: true, settledAt: true } }),
      this.prisma.financialEntrySettlement.findMany({ where: { companyId, settledAt: { lt: to }, entry: { type: 'PAYABLE' } }, select: { amount: true, settledAt: true } }),
    ]);
    const inDay = (d: Date) => d >= from && d < to;
    const beforeDay = (d: Date) => d < from;
    const sum = (items: any[], predicate: (x: any) => boolean, amount: (x: any) => number) => items.filter(predicate).reduce((total, x) => total + amount(x), 0);
    const cashMethod = (method: string) => method === 'CASH';
    const isCashAccount = (account: string | null | undefined) => account === 'CASH';
    const balanceFor = (when: (d: Date) => boolean) => {
      const salesCash = sum(payments, p => when(p.createdAt) && cashMethod(p.method), p => Number(p.netAmount));
      const salesBank = sum(payments, p => when(p.createdAt) && !cashMethod(p.method), p => Number(p.netAmount));
      const refundsCash = sum(refunds, r => when(r.createdAt) && cashMethod(r.method), r => Number(r.amount));
      const refundsBank = sum(refunds, r => when(r.createdAt) && !cashMethod(r.method), r => Number(r.amount));
      const incomeCash = sum(manualRevenues, r => when(r.occurredAt) && isCashAccount(r.account), r => Number(r.amount));
      const incomeBank = sum(manualRevenues, r => when(r.occurredAt) && !isCashAccount(r.account), r => Number(r.amount));
      const expensesCash = sum(expenses, e => when(e.occurredAt) && isCashAccount(e.account), e => Number(e.amount));
      const expensesBank = sum(expenses, e => when(e.occurredAt) && !isCashAccount(e.account), e => Number(e.amount));
      return { cash: money(salesCash - refundsCash + incomeCash - expensesCash), bank: money(salesBank - refundsBank + incomeBank - expensesBank) };
    };
    const opening = balanceFor(beforeDay);
    const day = balanceFor(inDay);
    const salesReceived = sum(payments, p => inDay(p.createdAt), p => Number(p.amount));
    const receivablesReceived = sum(receivableSettlements, s => inDay(s.settledAt), s => Number(s.amount));
    const allManualIncome = sum(manualRevenues, r => inDay(r.occurredAt), r => Number(r.amount));
    const otherIncome = Math.max(0, allManualIncome - receivablesReceived);
    const purchasesPaid = sum(expenses, e => inDay(e.occurredAt) && e.category === 'PURCHASE', e => Number(e.amount));
    const billsPaid = sum(payableSettlements, s => inDay(s.settledAt), s => Number(s.amount));
    const totalOutflows = sum(expenses, e => inDay(e.occurredAt), e => Number(e.amount));
    const otherExpenses = Math.max(0, totalOutflows - purchasesPaid - billsPaid);
    const totalInflows = sum(payments, p => inDay(p.createdAt), p => Number(p.netAmount)) + allManualIncome;
    const closing = { cash: money(opening.cash.plus(day.cash)), bank: money(opening.bank.plus(day.bank)) };
    return {
      date,
      openingBalance: { cash: opening.cash, bank: opening.bank, total: money(opening.cash.plus(opening.bank)) },
      salesReceived: money(salesReceived),
      receivablesReceived: money(receivablesReceived),
      otherIncome: money(otherIncome),
      totalInflows: money(totalInflows),
      purchasesPaid: money(purchasesPaid),
      billsPaid: money(billsPaid),
      otherExpenses: money(otherExpenses),
      totalOutflows: money(totalOutflows),
      closingBalance: { cash: closing.cash, bank: closing.bank, total: money(closing.cash.plus(closing.bank)) },
      movement: { cash: day.cash, bank: day.bank },
    };
  }

  @Get('entries') @RequirePermissions('financial.view') listEntries(@CurrentTenant() companyId:string){return this.prisma.financialEntry.findMany({where:{companyId},orderBy:[{dueDate:'asc'},{createdAt:'desc'}],take:500});}
 @Post('entries') @RequirePermissions('financial.manage') async createEntry(@CurrentTenant() companyId:string,@Body() dto:CreateEntryDto){const description=dto.description.trim(),amount=Number(dto.amount);if(!description||!Number.isFinite(amount)||amount<=0)throw new BadRequestException('Descrição e valor válido são obrigatórios');const immediate=dto.type==='INCOME'||dto.type==='EXPENSE';const account=dto.account??(dto.paymentMethod==='CASH'?'CASH':dto.paymentMethod==='PIX'?'PIX':'BANCO_INTER');const at=dto.occurredAt?new Date(dto.occurredAt):new Date();return this.prisma.$transaction(async tx=>{const e=await tx.financialEntry.create({data:{companyId,type:dto.type,description,partyName:dto.partyName||null,amount:money(amount),paidAmount:immediate?money(amount):money(0),dueDate:dto.dueDate?new Date(dto.dueDate):null,occurredAt:at,status:immediate?'PAID':'PENDING',settledAt:immediate?at:null}});if(immediate){if(dto.type==='EXPENSE')await tx.expense.create({data:{companyId,description,amount:money(amount),category:'OTHER',account,paymentMethod:dto.paymentMethod,occurredAt:at,referenceType:'FINANCIAL_ENTRY',referenceId:e.id}});await tx.financialTransaction.create({data:{companyId,type:dto.type==='INCOME'?'REVENUE':'EXPENSE',amount:money(amount),account,description,occurredAt:at,referenceType:'FINANCIAL_ENTRY',referenceId:e.id,idempotencyKey:'FINANCIAL_ENTRY:'+e.id}});await tx.financialEntrySettlement.create({data:{companyId,entryId:e.id,amount:money(amount),paymentMethod:dto.paymentMethod??'PIX',account,settledAt:at}});}return e;});}
 @Post('entries/:id/settlements') @RequirePermissions('financial.manage') async settleEntry(@CurrentTenant() companyId:string,@Param('id') id:string,@Body() dto:SettleEntryDto){const amount=Number(dto.amount);if(!Number.isFinite(amount)||amount<=0)throw new BadRequestException('Valor inválido');return this.prisma.$transaction(async tx=>{const e=await tx.financialEntry.findFirst({where:{id,companyId}});if(!e)throw new NotFoundException('Conta não encontrada');if(e.status==='PAID'||e.status==='CANCELLED')throw new BadRequestException('Conta encerrada');const rest=Number(e.amount)-Number(e.paidAmount);if(amount>rest+0.001)throw new BadRequestException('Valor excede o saldo pendente');const paid=money(Number(e.paidAmount)+amount),done=Number(paid)>=Number(e.amount)-0.001,at=dto.settledAt?new Date(dto.settledAt):new Date(),account=dto.account??(dto.paymentMethod==='CASH'?'CASH':dto.paymentMethod==='PIX'?'PIX':'BANCO_INTER');const s=await tx.financialEntrySettlement.create({data:{companyId,entryId:id,amount:money(amount),paymentMethod:dto.paymentMethod,account,settledAt:at}});await tx.financialEntry.update({where:{id},data:{paidAmount:paid,status:done?'PAID':'PARTIALLY_PAID',settledAt:done?at:null}});const expense=e.type==='PAYABLE'||e.type==='EXPENSE';if(expense)await tx.expense.create({data:{companyId,description:e.description,amount:money(amount),category:'OTHER',account,paymentMethod:dto.paymentMethod,occurredAt:at,referenceType:'FINANCIAL_ENTRY_SETTLEMENT',referenceId:s.id}});await tx.financialTransaction.create({data:{companyId,type:expense?'EXPENSE':'REVENUE',amount:money(amount),account,description:e.description,occurredAt:at,referenceType:'FINANCIAL_ENTRY_SETTLEMENT',referenceId:s.id,idempotencyKey:'FIN_ENTRY_SETTLEMENT:'+s.id}});return{paidAmount:paid,status:done?'PAID':'PARTIALLY_PAID'};});}
 }
@Module({ controllers: [FinancialController], providers: [FinancialSummaryService, InvestmentBalanceService] }) export class FinancialModule {}
