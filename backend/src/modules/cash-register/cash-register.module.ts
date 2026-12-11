import { BadRequestException, Body, Controller, Get, Module, Param, Post, Query } from '@nestjs/common'; import { ApiTags } from '@nestjs/swagger'; import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator'; import { Type } from 'class-transformer'; import { PrismaService } from '../../database/prisma.service'; import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator'; import { RequirePermissions } from '../../common/decorators/permissions.decorator'; import { AuthUser } from '../../common/interfaces/auth-user.interface'; import { AuditService } from '../audit/audit.service'; import { CashReconciliationService, CashMovementLike } from './services/cash-reconciliation.service'; import { money, toDecimal } from '../../common/utils/money';
class OpenCashDto { @IsOptional() @IsString() cashRegisterId?: string; @IsNumber() @Type(() => Number) openingBalance!: number; }
class CloseCashDto { @IsNumber() @Type(() => Number) actualClosingBalance!: number; @IsOptional() @IsString() closingNotes?: string; @IsOptional() @IsBoolean() confirmWithOpenOrders?: boolean; }
class MovementDto { @IsString() type!: 'DEPOSIT'|'WITHDRAWAL'|'ADJUSTMENT'; @IsNumber() @Type(() => Number) amount!: number; @IsString() description!: string; }
@ApiTags('cash-register') @Controller('cash-register') class CashRegisterController { constructor(private readonly prisma: PrismaService, private readonly recon: CashReconciliationService, private readonly audit: AuditService) {}
  @Get('current') @RequirePermissions('cash.view') async current(@CurrentTenant() companyId: string) { const s = await this.prisma.cashSession.findFirst({ where: { companyId, status: 'OPEN' }, orderBy: { openedAt: 'desc' }, include: { cashRegister: true } }); if (!s) return { status: 'CASH_CLOSED', session: null }; return { status: 'CASH_OPEN', session: s, openedAt: s.openedAt, operatorId: s.operatorId }; }
  @Get('registers') @RequirePermissions('cash.view') registers(@CurrentTenant() companyId: string) { return this.prisma.cashRegister.findMany({ where: { companyId, status: 'ACTIVE' } }); }
  @Get('sessions') @RequirePermissions('cash.view') sessions(@CurrentTenant() companyId: string, @Query('take') take?: string) { return this.prisma.cashSession.findMany({ where: { companyId }, orderBy: { openedAt: 'desc' }, take: Math.min(100, Number(take) || 50) }); }
  @Get('sessions/:id/movements') @RequirePermissions('cash.view') movements(@CurrentTenant() companyId: string, @Param('id') id: string) { return this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id }, orderBy: { occurredAt: 'asc' } }); }
  @Post('open') @RequirePermissions('cash.open') async open(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() dto: OpenCashDto) { if (dto.openingBalance < 0) throw new BadRequestException('Saldo inicial inválido'); const register = dto.cashRegisterId ? await this.prisma.cashRegister.findFirstOrThrow({ where: { id: dto.cashRegisterId, companyId } }) : await this.prisma.cashRegister.findFirst({ where: { companyId, status: 'ACTIVE' } }); if (!register) throw new BadRequestException('Nenhum caixa cadastrado'); if (!register.allowMultipleSessions) { const open = await this.prisma.cashSession.findFirst({ where: { companyId, cashRegisterId: register.id, status: 'OPEN' } }); if (open) throw new BadRequestException('Já existe uma sessão de caixa aberta neste caixa'); } const session = await this.prisma.$transaction(async (tx) => { const s = await tx.cashSession.create({ data: { companyId, cashRegisterId: register.id, operatorId: user.userId, openingBalance: money(dto.openingBalance) } }); await tx.cashMovement.create({ data: { companyId, cashSessionId: s.id, type: 'OPENING', amount: money(dto.openingBalance), description: 'Abertura de caixa', operatorId: user.userId } }); return s; }); await this.audit.record({ companyId, userId: user.userId, action: 'cash.open', entityType: 'CashSession', entityId: session.id, after: { openingBalance: dto.openingBalance } }); return session; }

  @Get('today/summary') @RequirePermissions('cash.view') async todaySummary(@CurrentTenant() companyId: string) {
    const settings = await this.prisma.companySettings.findUnique({ where: { companyId }, select: { timezone: true } });
    const timezone = settings?.timezone || 'America/Recife';
    const now = new Date();
    const dateParts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const part = (type: string) => dateParts.find((p) => p.type === type)?.value ?? '0';
    const year = Number(part('year')); const month = Number(part('month')); const day = Number(part('day'));
    const utcMidnight = Date.UTC(year, month - 1, day);
    const localAtUtcMidnight = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(utcMidnight));
    const value = (type: string) => Number(localAtUtcMidnight.find((p) => p.type === type)?.value ?? 0);
    const representedAsUtc = Date.UTC(value('year'), value('month') - 1, value('day'), value('hour'), value('minute'), value('second'));
    const start = new Date(utcMidnight - (representedAsUtc - utcMidnight));
    const payments = await this.prisma.payment.findMany({ where: { companyId, createdAt: { gte: start }, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } }, select: { method: true, amount: true, feeAmount: true, netAmount: true } });
    return this.aggregateReceipts(payments);
  }

  @Get(':id/open-orders') @RequirePermissions('cash.view') async openOrders(@CurrentTenant() companyId: string, @Param('id') id: string) {
    const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } });
    if (!session) throw new BadRequestException('Sessão de caixa não está aberta');
    return this.prisma.order.findMany({ where: { companyId, cashSessionId: id, status: { not: 'CANCELLED' }, OR: [{ status: { notIn: ['DELIVERED', 'COMPLETED'] } }, { paymentStatus: { not: 'PAID' } }] }, select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true, createdAt: true, customer: { select: { name: true } } }, orderBy: { createdAt: 'asc' } });
  }
  @Get(':id/summary') @RequirePermissions('cash.view') async summary(@CurrentTenant() companyId: string, @Param('id') id: string) { return this.receiptsByMethod(companyId, id); }

  async receiptsByMethod(companyId: string, sessionId: string) {
    const session = await this.prisma.cashSession.findFirst({ where: { id: sessionId, companyId } });
    if (!session) throw new BadRequestException('Sessão de caixa não encontrada');
    const payments = await this.prisma.payment.findMany({ where: { companyId, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, OR: [
      { cashSessionId: sessionId },
      { order: { cashSessionId: sessionId } },
    ] }, select: { method: true, amount: true, feeAmount: true, netAmount: true } });
    return this.aggregateReceipts(payments);
  }
  aggregateReceipts(payments: { method: string; amount: unknown; feeAmount: unknown; netAmount: unknown }[]) {
    const agg = new Map<string, { method: string; gross: number; fee: number; net: number; count: number }>();
    for (const p of payments) { const cur = agg.get(p.method) ?? { method: p.method, gross: 0, fee: 0, net: 0, count: 0 }; cur.gross += Number(p.amount); cur.fee += Number(p.feeAmount); cur.net += Number(p.netAmount); cur.count += 1; agg.set(p.method, cur); }
    const byMethod = [...agg.values()].map((x) => ({ ...x, gross: x.gross.toFixed(2), fee: x.fee.toFixed(2), net: x.net.toFixed(2) }));
    const totals = payments.reduce((a, p) => ({ gross: a.gross + Number(p.amount), fee: a.fee + Number(p.feeAmount), net: a.net + Number(p.netAmount) }), { gross: 0, fee: 0, net: 0 });
    return { byMethod, totals: { gross: totals.gross.toFixed(2), fee: totals.fee.toFixed(2), net: totals.net.toFixed(2) } };
  }
  @Post(':id/movement') @RequirePermissions('cash.adjust') async movement(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: MovementDto) { const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } }); if (!session) throw new BadRequestException('Sessão de caixa não está aberta'); const amount = toDecimal(dto.amount); const signed = dto.type === 'WITHDRAWAL' ? amount.neg() : amount; const m = await this.prisma.cashMovement.create({ data: { companyId, cashSessionId: id, type: dto.type, amount: signed, description: dto.description, operatorId: user.userId } }); await this.audit.record({ companyId, userId: user.userId, action: `cash.${dto.type.toLowerCase()}`, entityType: 'CashMovement', entityId: m.id, after: { amount: signed } }); return m; }
  @Post(':id/close') @RequirePermissions('cash.close')
  async close(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CloseCashDto) {
    const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } });
    if (!session) throw new BadRequestException('Sessão de caixa não está aberta');
    // Recheck on the server immediately before closing; never trust only the client confirmation.
    const pendingOrders = await this.prisma.order.findMany({
      where: { companyId, cashSessionId: id, status: { not: 'CANCELLED' }, OR: [{ status: { notIn: ['DELIVERED', 'COMPLETED'] } }, { paymentStatus: { not: 'PAID' } }] },
      select: { id: true, orderNumber: true, status: true, paymentStatus: true, total: true },
      orderBy: { createdAt: 'asc' },
    });
    if (pendingOrders.length > 0 && dto.confirmWithOpenOrders !== true) {
      throw new BadRequestException({ message: 'Existem pedidos em aberto vinculados a este caixa. Confirme se deseja prosseguir.', pendingOrders });
    }
    const movements = await this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id } });
    const result = this.recon.reconcile(session.openingBalance, movements.map((m) => ({ type: m.type, amount: m.amount })) as CashMovementLike[], dto.actualClosingBalance);
    const closed = await this.prisma.$transaction(async (tx) => {
      await tx.cashMovement.create({ data: { companyId, cashSessionId: id, type: 'CLOSING', amount: money(dto.actualClosingBalance), description: 'Fechamento de caixa', operatorId: user.userId } });
      return tx.cashSession.update({ where: { id }, data: { status: 'CLOSED', closedAt: new Date(), expectedClosingBalance: result.expectedClosingBalance, actualClosingBalance: result.actualClosingBalance, difference: result.difference, closingNotes: dto.closingNotes, closedBy: user.userId } });
    });
    const receipts = await this.receiptsByMethod(companyId, id);
    await this.audit.record({ companyId, userId: user.userId, action: 'cash.close', entityType: 'CashSession', entityId: id, after: { ...result, pendingOrdersConfirmed: pendingOrders.length > 0, pendingOrderIds: pendingOrders.map((order) => order.id) } });
    return { session: closed, reconciliation: result, receipts, pendingOrdersConfirmed: pendingOrders.length > 0, pendingOrdersCount: pendingOrders.length };
  }

}
@Module({ controllers: [CashRegisterController], providers: [CashReconciliationService], exports: [CashReconciliationService] }) export class CashRegisterModule {}
