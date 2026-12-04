import { BadRequestException, Body, Controller, Get, Module, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { ProductsModule } from '../products/products.module';
import { ProductsService } from '../products/products.service';

class RecipeItemDto { @IsString() ingredientId!: string; @IsNumber() @Type(() => Number) quantity!: number; @IsString() unit!: string; @IsOptional() @IsNumber() @Type(() => Number) wasteFactorPercent?: number; }
class RecipeDto {
  @IsOptional() @IsNumber() @Type(() => Number) yieldQuantity?: number;
  @IsOptional() @IsString() yieldUnit?: string;
  @IsOptional() @IsNumber() @Type(() => Number) laborCost?: number;
  @IsOptional() @IsNumber() @Type(() => Number) packagingCost?: number;
  @IsOptional() @IsNumber() @Type(() => Number) indirectCost?: number;
  @IsArray() @ValidateNested({ each: true }) @Type(() => RecipeItemDto) items!: RecipeItemDto[];
}

@ApiTags('recipes')
@Controller('recipes')
class RecipesController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  @Get('product/:productId')
  @RequirePermissions('recipes.manage')
  async get(@CurrentTenant() companyId: string, @Param('productId') productId: string) {
    await this.prisma.product.findFirstOrThrow({ where: { id: productId, companyId } });
    return this.prisma.recipe.findFirst({ where: { productId, companyId }, include: { items: true } });
  }

  @Put('product/:productId')
  @RequirePermissions('recipes.manage')
  async upsert(@CurrentTenant() companyId: string, @Param('productId') productId: string, @Body() dto: RecipeDto) {
    await this.prisma.product.findFirstOrThrow({ where: { id: productId, companyId } });
    // validate ingredients belong to company
    const ids = dto.items.map((i) => i.ingredientId);
    const count = await this.prisma.ingredient.count({ where: { id: { in: ids }, companyId } });
    if (count !== ids.length) throw new BadRequestException('Insumo inválido na receita');

    const recipe = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.recipe.findFirst({ where: { productId, companyId } });
      const base = { yieldQuantity: dto.yieldQuantity ?? 1, yieldUnit: dto.yieldUnit ?? 'unit', laborCost: dto.laborCost ?? 0, packagingCost: dto.packagingCost ?? 0, indirectCost: dto.indirectCost ?? 0 };
      let rec;
      if (existing) {
        await tx.recipeItem.deleteMany({ where: { recipeId: existing.id } });
        rec = await tx.recipe.update({ where: { id: existing.id }, data: base });
      } else {
        rec = await tx.recipe.create({ data: { companyId, productId, ...base } });
      }
      await tx.recipeItem.createMany({ data: dto.items.map((i) => ({ companyId, recipeId: rec.id, ingredientId: i.ingredientId, quantity: i.quantity, unit: i.unit, wasteFactorPercent: i.wasteFactorPercent ?? 0 })) });
      return rec;
    });
    await this.products.recomputeCost(companyId, productId);
    return this.prisma.recipe.findUniqueOrThrow({ where: { id: recipe.id }, include: { items: true } });
  }
}

@Module({ imports: [ProductsModule], controllers: [RecipesController] })
export class RecipesModule {}
