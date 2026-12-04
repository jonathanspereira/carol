import { BadRequestException, Body, Controller, Get, Module, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AuditService } from '../audit/audit.service';
import { CashReconciliationService, CashMovementLike } from './services/cash-reconciliation.service';
import { money, toDecimal } from '../../common/utils/money';

class OpenCashDto { @IsOptional() @IsString() cashRegisterId?: string; @IsNumber() @Type(() => Number) openingBalance!: number; }
class CloseCashDto { @IsNumber() @Type(() => Number) actualClosingBalance!: number; @IsOptional() @IsString() closingNotes?: string; }
class MovementDto { @IsString() type!: 'DEPOSIT' | 'WITHDRAWAL' | 'ADJUSTMENT'; @IsNumber() @Type(() => Number) amount!: number; @IsString() description!: string; }

@ApiTags('cash-register')
@Controller('cash-register')
class CashRegisterController {
  constructor(private readonly prisma: PrismaService, private readonly recon: CashReconciliationService, private readonly audit: AuditService) {}

  @Get('current')
  @RequirePermissions('cash.view')
  async current(@CurrentTenant() companyId: string) {
    const session = await this.prisma.cashSession.findFirst({ where: { companyId, status: 'OPEN' }, orderBy: { openedAt: 'desc' }, include: { cashRegister: true } });
    if (!session) return { status: 'CASH_CLOSED', session: null };
    return { status: 'CASH_OPEN', session, openedAt: session.openedAt, operatorId: session.operatorId };
  }

  @Get('registers')
  @RequirePermissions('cash.view')
  registers(@CurrentTenant() companyId: string) { return this.prisma.cashRegister.findMany({ where: { companyId, status: 'ACTIVE' } }); }

  @Get('sessions')
  @RequirePermissions('cash.view')
  sessions(@CurrentTenant() companyId: string, @Query('take') take?: string) { return this.prisma.cashSession.findMany({ where: { companyId }, orderBy: { openedAt: 'desc' }, take: Math.min(100, Number(take) || 50) }); }

  @Get('sessions/:id/movements')
  @RequirePermissions('cash.view')
  movements(@CurrentTenant() companyId: string, @Param('id') id: string) { return this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id }, orderBy: { occurredAt: 'asc' } }); }

  @Post('open')
  @RequirePermissions('cash.open')
  async open(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() dto: OpenCashDto) {
    if (dto.openingBalance < 0) throw new BadRequestException('Saldo inicial inválido');
    const register = dto.cashRegisterId
      ? await this.prisma.cashRegister.findFirstOrThrow({ where: { id: dto.cashRegisterId, companyId } })
      : await this.prisma.cashRegister.findFirst({ where: { companyId, status: 'ACTIVE' } });
    if (!register) throw new BadRequestException('Nenhum caixa cadastrado');
    if (!register.allowMultipleSessions) {
      const open = await this.prisma.cashSession.findFirst({ where: { companyId, cashRegisterId: register.id, status: 'OPEN' } });
      if (open) throw new BadRequestException('Já existe uma sessão de caixa aberta neste caixa');
    }
    const session = await this.prisma.$transaction(async (tx) => {
      const s = await tx.cashSession.create({ data: { companyId, cashRegisterId: register.id, operatorId: user.userId, openingBalance: money(dto.openingBalance) } });
      await tx.cashMovement.create({ data: { companyId, cashSessionId: s.id, type: 'OPENING', amount: money(dto.openingBalance), description: 'Abertura de caixa', operatorId: user.userId } });
      return s;
    });
    await this.audit.record({ companyId, userId: user.userId, action: 'cash.open', entityType: 'CashSession', entityId: session.id, after: { openingBalance: dto.openingBalance } });
    return session;
  }

  @Post(':id/movement')
  @RequirePermissions('cash.adjust')
  async movement(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: MovementDto) {
    const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } });
    if (!session) throw new BadRequestException('Sessão de caixa não está aberta');
    const amount = toDecimal(dto.amount);
    // WITHDRAWAL removes cash; ADJUSTMENT is signed; DEPOSIT adds
    const signed = dto.type === 'WITHDRAWAL' ? amount.neg() : amount;
    const movement = await this.prisma.cashMovement.create({ data: { companyId, cashSessionId: id, type: dto.type, amount: signed, description: dto.description, operatorId: user.userId } });
    await this.audit.record({ companyId, userId: user.userId, action: `cash.${dto.type.toLowerCase()}`, entityType: 'CashMovement', entityId: movement.id, after: { amount: signed } });
    return movement;
  }

  @Post(':id/close')
  @RequirePermissions('cash.close')
  async close(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CloseCashDto) {
    const session = await this.prisma.cashSession.findFirst({ where: { id, companyId, status: 'OPEN' } });
    if (!session) throw new BadRequestException('Sessão de caixa não está aberta');
    const movements = await this.prisma.cashMovement.findMany({ where: { companyId, cashSessionId: id } });
    const movLike: CashMovementLike[] = movements.map((m) => ({ type: m.type, amount: m.amount }));
    const result = this.recon.reconcile(session.openingBalance, movLike, dto.actualClosingBalance);

    const closed = await this.prisma.$transaction(async (tx) => {
      await tx.cashMovement.create({ data: { companyId, cashSessionId: id, type: 'CLOSING', amount: money(dto.actualClosingBalance), description: 'Fechamento de caixa', operatorId: user.userId } });
      return tx.cashSession.update({
        where: { id },
        data: { status: 'CLOSED', closedAt: new Date(), expectedClosingBalance: result.expectedClosingBalance, actualClosingBalance: result.actualClosingBalance, difference: result.difference, closingNotes: dto.closingNotes, closedBy: user.userId }
      });
    });
    await this.audit.record({ companyId, userId: user.userId, action: 'cash.close', entityType: 'CashSession', entityId: id, after: result });
    return { session: closed, reconciliation: result };
  }
}

@Module({ controllers: [CashRegisterController], providers: [CashReconciliationService], exports: [CashReconciliationService] })
export class CashRegisterModule {}
