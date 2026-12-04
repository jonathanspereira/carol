import { BadRequestException, Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { InventoryDeductionService } from './services/inventory-deduction.service';
import { toDecimal } from '../../common/utils/money';

class AdjustDto { @IsNumber() @Type(() => Number) delta!: number; @IsOptional() @IsString() reason?: string; }
class MovementDto { @IsNumber() @Type(() => Number) quantity!: number; @IsOptional() @IsString() reason?: string; @IsOptional() @IsNumber() @Type(() => Number) unitCost?: number; }

@ApiTags('inventory')
@Controller('inventory')
class InventoryController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('inventory.view')
  async list(@CurrentTenant() companyId: string) {
    const items = await this.prisma.inventory.findMany({ where: { companyId }, include: { ingredient: true, product: true }, orderBy: { updatedAt: 'desc' } });
    return { items, alerts: items.filter((i) => i.currentQuantity.lte(i.minQuantity)) };
  }

  @Get('movements')
  @RequirePermissions('inventory.view')
  movements(@CurrentTenant() companyId: string) {
    return this.prisma.inventoryMovement.findMany({ where: { companyId }, orderBy: { occurredAt: 'desc' }, take: 200 });
  }

  @Post(':inventoryId/adjust')
  @RequirePermissions('inventory.manage')
  async adjust(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: AdjustDto) {
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.delta), 'ADJUSTMENT', dto.reason ?? 'Ajuste');
  }

  @Post(':inventoryId/entry')
  @RequirePermissions('inventory.manage')
  async entry(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: MovementDto) {
    if (dto.quantity <= 0) throw new BadRequestException('Quantidade deve ser positiva');
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.quantity), 'PURCHASE', dto.reason ?? 'Entrada', dto.unitCost);
  }

  @Post(':inventoryId/exit')
  @RequirePermissions('inventory.manage')
  async exit(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: MovementDto) {
    if (dto.quantity <= 0) throw new BadRequestException('Quantidade deve ser positiva');
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.quantity).neg(), 'LOSS', dto.reason ?? 'Saída');
  }

  private async move(companyId: string, operatorId: string, inventoryId: string, delta: ReturnType<typeof toDecimal>, type: 'ADJUSTMENT' | 'PURCHASE' | 'LOSS', reason: string, unitCost?: number) {
    return this.prisma.$transaction(async (tx) => {
      const inv = await tx.inventory.findFirst({ where: { id: inventoryId, companyId } });
      if (!inv) throw new BadRequestException('Item de inventário não encontrado');
      const newQty = inv.currentQuantity.plus(delta);
      const updated = await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty } });
      await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type, quantity: delta, balanceAfter: newQty, unitCost: unitCost ?? inv.unitCost, operatorId, reason, referenceType: 'MANUAL', referenceId: null } });
      return updated;
    });
  }
}

@Module({ controllers: [InventoryController], providers: [InventoryDeductionService], exports: [InventoryDeductionService] })
export class InventoryModule {}
