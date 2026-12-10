import { BadRequestException, Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { InventoryDeductionService } from './services/inventory-deduction.service';
import { Decimal, toDecimal } from '../../common/utils/money';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';

class AdjustDto { @IsNumber() @Type(() => Number) delta!: number; @IsOptional() @IsString() reason?: string; }
class MovementDto { @IsNumber() @Type(() => Number) quantity!: number; @IsOptional() @IsString() reason?: string; @IsOptional() @IsNumber() @Type(() => Number) unitCost?: number; }

@ApiTags('inventory')
@Controller('inventory')
class InventoryController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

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
  adjust(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: AdjustDto) {
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.delta), 'ADJUSTMENT', dto.reason ?? 'Ajuste');
  }
  @Post(':inventoryId/entry')
  @RequirePermissions('inventory.manage')
  async entry(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: MovementDto) {
    if (dto.quantity <= 0) throw new BadRequestException('Quantidade deve ser positiva');
    if (dto.unitCost !== undefined && dto.unitCost < 0) throw new BadRequestException('Custo unitário inválido');
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.quantity), 'PURCHASE', dto.reason ?? 'Entrada', dto.unitCost);
  }
  @Post(':inventoryId/exit')
  @RequirePermissions('inventory.manage')
  async exit(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('inventoryId') inventoryId: string, @Body() dto: MovementDto) {
    if (dto.quantity <= 0) throw new BadRequestException('Quantidade deve ser positiva');
    return this.move(companyId, user.userId, inventoryId, toDecimal(dto.quantity).neg(), 'LOSS', dto.reason ?? 'Saída');
  }

  private async move(companyId: string, operatorId: string, inventoryId: string, delta: Decimal, type: 'ADJUSTMENT' | 'PURCHASE' | 'LOSS', reason: string, unitCost?: number) {
    const result = await this.prisma.$transaction(async (tx) => {
      const inv = await tx.inventory.findFirst({ where: { id: inventoryId, companyId } });
      if (!inv) throw new BadRequestException('Item de inventário não encontrado');
      const newQuantity = inv.currentQuantity.plus(delta);
      let nextUnitCost = inv.unitCost;
      if (type === 'PURCHASE' && unitCost !== undefined) {
        const incomingCost = toDecimal(unitCost);
        nextUnitCost = inv.currentQuantity.gt(0)
          ? inv.currentQuantity.times(inv.unitCost).plus(delta.times(incomingCost)).div(newQuantity)
          : incomingCost;
      }
      const updated = await tx.inventory.update({
        where: { id: inv.id },
        data: { currentQuantity: newQuantity, unitCost: nextUnitCost },
      });
      await tx.inventoryMovement.create({
        data: {
          companyId, inventoryId: inv.id, type, quantity: delta, balanceAfter: newQuantity,
          unitCost: unitCost ?? inv.unitCost, operatorId, reason, referenceType: 'MANUAL',
        },
      });
      if (inv.ingredientId && type === 'PURCHASE' && unitCost !== undefined) {
        await tx.ingredient.update({ where: { id: inv.ingredientId }, data: { averageCost: nextUnitCost } });
      }
      return { updated, ingredientId: inv.ingredientId, productId: inv.productId };
    }, { isolationLevel: 'Serializable' });
    if (result.ingredientId && type === 'PURCHASE' && unitCost !== undefined) {
      const rows = await this.prisma.recipeItem.findMany({
        where: { ingredientId: result.ingredientId, companyId },
        select: { recipe: { select: { productId: true } } },
      });
      const productIds = [...new Set(rows.map((row) => row.recipe.productId))];
      await Promise.all(productIds.map((productId) => this.products.recomputeCost(companyId, productId)));
    }
    return result.updated;
  }
}

@Module({
  imports: [ProductsModule],
  controllers: [InventoryController],
  providers: [InventoryDeductionService],
  exports: [InventoryDeductionService],
})
export class InventoryModule {}
