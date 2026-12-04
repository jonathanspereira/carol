import { BadRequestException, Body, Controller, Get, Module, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { ComboPricingService } from './services/combo-pricing.service';

class ComboItemDto { @IsString() productId!: string; @IsNumber() @Type(() => Number) quantity!: number; @IsOptional() @IsBoolean() optional?: boolean; }
class ComboDto { @IsString() name!: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsNumber() @Type(() => Number) comboPrice?: number; @IsOptional() @IsNumber() @Type(() => Number) discountPercent?: number; @IsOptional() @IsBoolean() active?: boolean; @IsArray() @ValidateNested({ each: true }) @Type(() => ComboItemDto) items!: ComboItemDto[]; }

@ApiTags('combos')
@Controller('combos')
class CombosController {
  constructor(private readonly prisma: PrismaService, private readonly pricing: ComboPricingService) {}

  @Get()
  list(@CurrentTenant() companyId: string) {
    return this.prisma.combo.findMany({ where: { companyId, deletedAt: null }, include: { items: true }, orderBy: { name: 'asc' } });
  }

  @Put(':id')
  @RequirePermissions('combos.manage')
  async upsert(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: ComboDto) {
    const productIds = dto.items.map((i) => i.productId);
    const count = await this.prisma.product.count({ where: { id: { in: productIds }, companyId } });
    if (count !== productIds.length) throw new BadRequestException('Produto inválido no combo');
    const combo = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.combo.findFirst({ where: { id, companyId } });
      const base = { name: dto.name, description: dto.description, comboPrice: dto.comboPrice, discountPercent: dto.discountPercent ?? 0, active: dto.active ?? true };
      let c;
      if (existing) { await tx.comboItem.deleteMany({ where: { comboId: id } }); c = await tx.combo.update({ where: { id }, data: base }); }
      else c = await tx.combo.create({ data: { companyId, ...base } });
      await tx.comboItem.createMany({ data: dto.items.map((i) => ({ companyId, comboId: c.id, productId: i.productId, quantity: i.quantity, optional: i.optional ?? false })) });
      return c;
    });
    return this.prisma.combo.findUniqueOrThrow({ where: { id: combo.id }, include: { items: true } });
  }

  @Post(':id/calculate')
  @RequirePermissions('pricing.view')
  async calculate(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: { includeOptional?: boolean }) {
    const combo = await this.prisma.combo.findFirst({ where: { id, companyId }, include: { items: { include: { product: true } } } });
    if (!combo) throw new BadRequestException('Combo não encontrado');
    return this.pricing.calculate(
      combo.items.map((i) => ({ unitPrice: i.product.salePrice, unitCost: i.product.totalCost, quantity: i.quantity, optional: i.optional })),
      { comboPrice: combo.comboPrice, discountPercent: combo.discountPercent, includeOptional: body?.includeOptional }
    );
  }
}

@Module({ controllers: [CombosController], providers: [ComboPricingService], exports: [ComboPricingService] })
export class CombosModule {}
