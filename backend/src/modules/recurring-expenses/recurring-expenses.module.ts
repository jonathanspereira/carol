import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ExpenseCategory, Prisma, RecurrenceInterval } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { money } from '../../common/utils/money';

const CATEGORIES = ['OPERATIONAL', 'PURCHASE', 'CARD_FEE', 'LABOR', 'TAX', 'OTHER'] as const;
const RECURRENCES = ['DAILY', 'WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY'] as const;

class CreateRecurringExpenseDto {
  @IsString() description!: string;
  @IsNumber() @Min(0) @Type(() => Number) amount!: number;
  @IsOptional() @IsEnum(CATEGORIES) category?: ExpenseCategory;
  @IsOptional() @IsEnum(RECURRENCES) recurrence?: RecurrenceInterval;
  @IsOptional() @IsString() dueDate?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}

class UpdateRecurringExpenseDto {
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) amount?: number;
  @IsOptional() @IsEnum(CATEGORIES) category?: ExpenseCategory;
  @IsOptional() @IsEnum(RECURRENCES) recurrence?: RecurrenceInterval;
  @IsOptional() @IsString() dueDate?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}

function parseDate(raw: string | null | undefined): Date | null | undefined { if (raw === undefined) return undefined; if (raw === null || raw === '') return null; const d = new Date(raw); if (Number.isNaN(d.getTime())) throw new BadRequestException('Data de vencimento inválida'); return d; }
function normDesc(raw: string): string { const t = raw.trim(); if (!t) throw new BadRequestException('Descrição é obrigatória'); if (t.length > 200) throw new BadRequestException('Descrição muito longa'); return t; }

export function stepPeriod(d: Date, recurrence: RecurrenceInterval, n = 1): Date { const r = new Date(d); switch (recurrence) { case 'DAILY': r.setUTCDate(r.getUTCDate() + n); break; case 'WEEKLY': r.setUTCDate(r.getUTCDate() + 7 * n); break; case 'MONTHLY': r.setUTCMonth(r.getUTCMonth() + n); break; case 'QUARTERLY': r.setUTCMonth(r.getUTCMonth() + 3 * n); break; case 'YEARLY': r.setUTCFullYear(r.getUTCFullYear() + n); break; } return r; }

@ApiTags('recurring-expenses')
@Controller('recurring-expenses')
class RecurringExpensesController { constructor(private readonly prisma: PrismaService) {}

  @Get() @RequirePermissions('expenses.manage') list(@CurrentTenant() companyId: string) { return this.prisma.recurringExpense.findMany({ where: { companyId }, orderBy: [{ active: 'desc' }, { createdAt: 'desc' }] }); }

  @Post() @RequirePermissions('expenses.manage') async create(@CurrentTenant() companyId: string, @Body() dto: CreateRecurringExpenseDto) {
    const description = normDesc(dto.description ?? '');
    const dup = await this.prisma.recurringExpense.findFirst({ where: { companyId, description, active: true } }); if (dup) throw new ConflictException('Já existe um custo fixo ativo com esta descrição');
    const amount = Number(dto.amount); if (!Number.isFinite(amount) || amount < 0) throw new BadRequestException('Valor inválido');
    try { return await this.prisma.recurringExpense.create({ data: { companyId, description, amount: money(amount), category: dto.category ?? 'OPERATIONAL', recurrence: dto.recurrence ?? 'MONTHLY', dueDate: parseDate(dto.dueDate) ?? null, active: dto.active ?? true } }); }
    catch (e) { if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Já existe um custo com esta descrição'); throw e; }
  }

  @Patch(':id') @RequirePermissions('expenses.manage') async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: UpdateRecurringExpenseDto) {
    const current = await this.prisma.recurringExpense.findFirst({ where: { id, companyId } }); if (!current) throw new BadRequestException('Custo fixo não encontrado');
    const data: Prisma.RecurringExpenseUpdateInput = {};
    if (dto.description !== undefined) data.description = normDesc(dto.description);
    if (dto.amount !== undefined) { const v = Number(dto.amount); if (!Number.isFinite(v) || v < 0) throw new BadRequestException('Valor inválido'); data.amount = money(v); }
    if (dto.category !== undefined) data.category = dto.category;
    if (dto.recurrence !== undefined) data.recurrence = dto.recurrence;
    if (dto.dueDate !== undefined) data.dueDate = parseDate(dto.dueDate) ?? null;
    if (dto.active !== undefined) data.active = dto.active;
    try { return await this.prisma.recurringExpense.update({ where: { id }, data }); } catch (e) { if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Já existe um custo com esta descrição'); throw e; }
  }

  @Delete(':id') @RequirePermissions('expenses.manage') async remove(@CurrentTenant() companyId: string, @Param('id') id: string) { const r = await this.prisma.recurringExpense.deleteMany({ where: { id, companyId } }); return { id, deleted: r.count > 0 }; }

  /** Materialize due periods into `Expense` + `FinancialTransaction`, idempotently. Keeps history intact. */
  @Post('generate') @RequirePermissions('expenses.manage') generate(@CurrentTenant() companyId: string, @Query('asOf') asOf?: string) { const when = asOf ? new Date(asOf) : new Date(); if (Number.isNaN(when.getTime())) throw new BadRequestException('Data inválida'); return materializeDueRecurringExpenses(this.prisma, companyId, when); }
}

/** Pure period expansion helper (tested). */
export function duePeriods(anchor: Date, recurrence: RecurrenceInterval, lastRunAt: Date | null, asOf: Date): Date[] { const out: Date[] = []; let period = anchor; if (lastRunAt) period = stepPeriod(lastRunAt, recurrence); let guard = 0; while (period <= asOf && guard < 500) { out.push(new Date(period)); period = stepPeriod(period, recurrence); guard++; } return out; }

export async function materializeDueRecurringExpenses(prisma: PrismaService, companyId: string, asOf: Date): Promise<{ created: number; skipped: number }> {
  const rows = await prisma.recurringExpense.findMany({ where: { companyId, active: true, dueDate: { not: null } } });
  let created = 0; let skipped = 0;
  for (const r of rows) {
    const anchor = r.dueDate as Date;
    const periods = duePeriods(anchor, r.recurrence, r.lastRunAt, asOf);
    let lastRunAt = r.lastRunAt;
    for (const period of periods) {
      const key = period.toISOString().slice(0, 10);
      const idempotencyKey = `RECURRING_EXPENSE:${r.id}:${key}`;
      const existing = await prisma.expense.findFirst({ where: { companyId, referenceType: 'RECURRING_EXPENSE', referenceId: r.id, occurredAt: period } });
      if (existing) { skipped++; lastRunAt = period; continue; }
      const txExists = await prisma.financialTransaction.findFirst({ where: { companyId, idempotencyKey } }); if (txExists) { skipped++; lastRunAt = period; continue; }
      await prisma.$transaction(async (tx) => {
        const exp = await tx.expense.create({ data: { companyId, category: r.category, description: r.description, amount: r.amount, occurredAt: period, referenceType: 'RECURRING_EXPENSE', referenceId: r.id } });
        await tx.financialTransaction.create({ data: { companyId, type: 'EXPENSE', category: r.category, amount: r.amount, description: r.description, occurredAt: period, referenceType: 'RECURRING_EXPENSE', referenceId: exp.id, idempotencyKey } });
      });
      created++; lastRunAt = period;
    }
    if (lastRunAt && lastRunAt !== r.lastRunAt) await prisma.recurringExpense.update({ where: { id: r.id }, data: { lastRunAt } });
  }
  return { created, skipped };
}


@Module({ controllers: [RecurringExpensesController], providers: [] }) export class RecurringExpensesModule {}
