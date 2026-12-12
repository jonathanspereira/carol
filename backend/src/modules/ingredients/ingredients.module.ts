import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { toDecimal } from '../../common/utils/money';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';

class IngredientDto {
  @IsString() name!: string;
  @IsString() baseUnit!: string;
  @IsOptional() @IsString() purchaseUnit?: string;
  @IsOptional() @IsNumber() @Type(() => Number) conversionFactor?: number;
  @IsOptional() @IsString() categoryId?: string | null;
}
class PurchaseDto {
  @IsNumber() @Type(() => Number) quantity!: number;
  @IsString() unit!: string;
  @IsNumber() @Type(() => Number) totalCost!: number;
  @IsOptional() @IsString() supplier?: string;
}

@ApiTags('ingredients')
@Controller('ingredients')
class IngredientsController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions('products.view')
  list(@CurrentTenant() companyId: string) {
    return this.prisma.ingredient.findMany({
      where: { companyId, deletedAt: null },
      include: { inventory: true, category: true },
      orderBy: { name: 'asc' },
    });
  }

  @Post()
  @RequirePermissions('ingredients.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: IngredientDto) {
    if (dto.categoryId) {
      await this.prisma.category.findFirstOrThrow({ where: { id: dto.categoryId, companyId, type: 'INGREDIENT', deletedAt: null } });
    }
    const ingredient = await this.prisma.ingredient.create({
      data: {
        companyId, name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit,
        conversionFactor: dto.conversionFactor ?? 1, categoryId: dto.categoryId || null,
      },
    });
    await this.prisma.inventory.create({
      data: { companyId, target: 'INGREDIENT', ingredientId: ingredient.id, unit: dto.baseUnit },
    });
    return ingredient;
  }

  @Patch(':id')
  @RequirePermissions('ingredients.manage')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<IngredientDto>) {
    const current = await this.prisma.ingredient.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    if (dto.baseUnit && dto.baseUnit !== current.baseUnit) {
      const [inventory, recipeUsage] = await Promise.all([
        this.prisma.inventory.findUnique({ where: { ingredientId: id } }),
        this.prisma.recipeItem.findFirst({ where: { ingredientId: id, companyId } }),
      ]);
      if ((inventory?.currentQuantity && !inventory.currentQuantity.isZero()) || recipeUsage) {
        throw new BadRequestException('Não é possível alterar a unidade base: este insumo possui estoque ou está vinculado a uma ficha técnica. Ajuste apenas a unidade de compra e a conversão.');
      }
    }
    if (dto.categoryId) {
      await this.prisma.category.findFirstOrThrow({ where: { id: dto.categoryId, companyId, type: 'INGREDIENT', deletedAt: null } });
    }
    const updated = await this.prisma.ingredient.update({
      where: { id },
      data: {
        name: dto.name, baseUnit: dto.baseUnit, purchaseUnit: dto.purchaseUnit,
        conversionFactor: dto.conversionFactor,
        categoryId: dto.categoryId === undefined ? undefined : dto.categoryId || null,
      },
    });
    if (dto.baseUnit && dto.baseUnit !== current.baseUnit) {
      await this.prisma.inventory.updateMany({ where: { ingredientId: id, companyId }, data: { unit: dto.baseUnit } });
    }
    return updated;
  }

  @Delete(':id')
  @RequirePermissions('ingredients.manage')
  async remove(@CurrentTenant() companyId: string, @Param('id') id: string) {
    const ingredient = await this.prisma.ingredient.findFirstOrThrow({
      where: { id, companyId, deletedAt: null },
    });
    const [inventory, recipeUsage] = await Promise.all([
      this.prisma.inventory.findUnique({ where: { ingredientId: id } }),
      this.prisma.recipeItem.findFirst({ where: { ingredientId: id, companyId } }),
    ]);
    if (inventory?.currentQuantity && !inventory.currentQuantity.isZero()) {
      throw new BadRequestException('Não é possível excluir este insumo porque existe saldo em estoque. Zere ou consuma o estoque antes de excluir.');
    }
    if (recipeUsage) {
      throw new BadRequestException('Não é possível excluir este insumo porque ele está vinculado a uma ficha técnica. Remova-o das receitas antes de excluir.');
    }
    // Soft delete preserves purchase and inventory history.
    await this.prisma.ingredient.update({
      where: { id: ingredient.id },
      data: { deletedAt: new Date() },
    });
    return { success: true };
  }

  @Post(':id/purchases')
  @RequirePermissions('inventory.manage')
  async purchase(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: PurchaseDto) {
    const ingredient = await this.prisma.ingredient.findFirst({
      where: { id, companyId, deletedAt: null },
    });
    if (!ingredient) throw new BadRequestException('Insumo não encontrado');
    if (!Number.isFinite(dto.quantity) || dto.quantity <= 0 || !Number.isFinite(dto.totalCost) || dto.totalCost < 0) {
      throw new BadRequestException('Informe uma quantidade e um custo válidos');
    }

    const unit = dto.unit.trim();
    if (unit !== ingredient.baseUnit && unit !== ingredient.purchaseUnit) {
      throw new BadRequestException(`Unidade "${unit}" incompatível. Use ${ingredient.baseUnit} ou ${ingredient.purchaseUnit ?? ingredient.baseUnit}.`);
    }
    const conversion = unit === ingredient.baseUnit ? toDecimal(1) : toDecimal(ingredient.conversionFactor);
    if (!conversion.isFinite() || conversion.lte(0)) throw new BadRequestException('Fator de conversão inválido');
    const baseQuantity = toDecimal(dto.quantity).times(conversion);
    if (baseQuantity.lte(0)) throw new BadRequestException('Quantidade convertida inválida');
    const incomingUnitCost = toDecimal(dto.totalCost).div(baseQuantity);

    const purchase = await this.prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory.findUnique({ where: { ingredientId: id } });
      const inv = inventory ?? await tx.inventory.create({
        data: { companyId, target: 'INGREDIENT', ingredientId: id, unit: ingredient.baseUnit },
      });
      const oldQuantity = inv.currentQuantity;
      const newQuantity = oldQuantity.plus(baseQuantity);
      // Moving weighted average: existing positive stock value + incoming purchase value.
      // If stock is zero/negative, the new receipt establishes the new average cost.
      const newAverageCost = oldQuantity.gt(0)
        ? oldQuantity.times(inv.unitCost).plus(baseQuantity.times(incomingUnitCost)).div(newQuantity)
        : incomingUnitCost;

      const created = await tx.ingredientPurchase.create({
        data: {
          companyId, ingredientId: id, quantity: dto.quantity, unit,
          totalCost: dto.totalCost, unitCost: incomingUnitCost, supplier: dto.supplier?.trim() || undefined,
        },
      });
      await tx.inventory.update({
        where: { id: inv.id },
        data: { currentQuantity: newQuantity, unitCost: newAverageCost },
      });
      await tx.inventoryMovement.create({
        data: {
          companyId, inventoryId: inv.id, type: 'PURCHASE', quantity: baseQuantity,
          balanceAfter: newQuantity, unitCost: incomingUnitCost,
          referenceType: 'INGREDIENT_PURCHASE', referenceId: created.id,
        },
      });
      await tx.ingredient.update({ where: { id }, data: { averageCost: newAverageCost } });
      return created;
    }, { isolationLevel: 'Serializable' });

    // Reprice every product whose recipe consumes this ingredient.
    const recipeRows = await this.prisma.recipeItem.findMany({
      where: { ingredientId: id, companyId },
      select: { recipe: { select: { productId: true } } },
    });
    const productIds = [...new Set(recipeRows.map((row) => row.recipe.productId))];
    await Promise.all(productIds.map((productId) => this.products.recomputeCost(companyId, productId)));
    return purchase;
  }
}

@Module({ imports: [ProductsModule], controllers: [IngredientsController] })
export class IngredientsModule {}
