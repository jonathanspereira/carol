import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { toDecimal } from '../../common/utils/money';

class IngredientDto { @IsString() name!: string; @IsString() baseUnit!: string; @IsOptional() @IsString() purchaseUnit?: string; @IsOptional() @IsNumber() @Type(() => Number) conversionFactor?: number; }
class PurchaseDto { @IsNumber() @Type(() => Number) quantity!: number; @IsString() unit!: string; @IsNumber() @Type(() => Number) totalCost!: number; @IsOptional() @IsString() supplier?: string; }

@ApiTags('ingredients')
@Controller('ingredients')
class IngredientsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('products.view')
  list(@CurrentTenant() companyId: string) {
    return this.prisma.ingredient.findMany({ where: { companyId, deletedAt: null }, include: { inventory: true }, orderBy: { name: 'asc' } });
  }

  @Post()
  @RequirePermissions('ingredients.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: IngredientDto) {
    const ingredient = await this.prisma.ingredient.create({ data: { companyId, name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit, conversionFactor: dto.conversionFactor ?? 1 } });
    await this.prisma.inventory.create({ data: { companyId, target: 'INGREDIENT', ingredientId: ingredient.id, unit: dto.baseUnit } });
    return ingredient;
  }

  @Patch(':id')
  @RequirePermissions('ingredients.manage')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<IngredientDto>) {
    await this.prisma.ingredient.findFirstOrThrow({ where: { id, companyId } });
    return this.prisma.ingredient.update({ where: { id }, data: { name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit, conversionFactor: dto.conversionFactor } });
  }

  @Post(':id/purchases')
  @RequirePermissions('inventory.manage')
  async purchase(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: PurchaseDto) {
    const ingredient = await this.prisma.ingredient.findFirst({ where: { id, companyId }, include: { inventory: true } });
    if (!ingredient) throw new BadRequestException('Insumo não encontrado');
    if (dto.quantity <= 0 || dto.totalCost < 0) throw new BadRequestException('Valores inválidos');

    // convert purchase unit -> base unit using conversionFactor
    const conversion = dto.unit === ingredient.baseUnit ? toDecimal(1) : ingredient.conversionFactor;
    const baseQty = toDecimal(dto.quantity).times(conversion);
    const unitCost = baseQty.isZero() ? toDecimal(0) : toDecimal(dto.totalCost).div(baseQty);

    return this.prisma.$transaction(async (tx) => {
      const purchase = await tx.ingredientPurchase.create({ data: { companyId, ingredientId: id, quantity: dto.quantity, unit: dto.unit, totalCost: dto.totalCost, unitCost, supplier: dto.supplier } });
      const inv = ingredient.inventory;
      if (inv) {
        // moving-average cost
        const oldQty = inv.currentQuantity;
        const oldCost = inv.unitCost;
        const newQty = oldQty.plus(baseQty);
        const newAvg = newQty.isZero() ? unitCost : oldQty.times(oldCost).plus(baseQty.times(unitCost)).div(newQty);
        await tx.inventory.update({ where: { id: inv.id }, data: { currentQuantity: newQty, unitCost: newAvg } });
        await tx.inventoryMovement.create({ data: { companyId, inventoryId: inv.id, type: 'PURCHASE', quantity: baseQty, balanceAfter: newQty, unitCost, referenceType: 'INGREDIENT_PURCHASE', referenceId: purchase.id } });
      }
      // update ingredient average cost
      await tx.ingredient.update({ where: { id }, data: { averageCost: unitCost } });
      return purchase;
    });
  }
}

@Module({ controllers: [IngredientsController] })
export class IngredientsModule {}
