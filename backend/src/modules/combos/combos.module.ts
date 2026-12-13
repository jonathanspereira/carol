import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { ComboPricingService } from './services/combo-pricing.service';
import { PricingModule } from '../pricing/pricing.module';

class ComboItemDto {
  @IsString() productId!: string;
  @IsNumber() @Min(0.01) @Type(() => Number) quantity!: number;
  @IsOptional() @IsBoolean() optional?: boolean;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) priceDelta?: number;
}

class ComboDto {
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsString() imageUrl?: string | null;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) comboPrice?: number | null;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) discountPercent?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() channelPrices?: Record<string, unknown>;
  @IsOptional() @IsString() anchorProductId?: string | null;
  @IsOptional() choiceGroups?: Array<{ id: string; name: string; required?: boolean; minSelect?: number; maxSelect?: number; productIds: string[] }>;
  @IsArray() @ValidateNested({ each: true }) @Type(() => ComboItemDto) items!: ComboItemDto[];
}

@ApiTags('combos')
@Controller('combos')
class CombosController {
  constructor(private readonly prisma: PrismaService, private readonly pricing: ComboPricingService) {}

  @Get()
  list(@CurrentTenant() companyId: string) {
    return this.prisma.combo.findMany({
      where: { companyId, deletedAt: null },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, salePrice: true, imageUrl: true, active: true, available: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  @Post()
  @RequirePermissions('combos.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: ComboDto) {
    return this.saveCombo(companyId, null, dto);
  }

  @Put(':id')
  @RequirePermissions('combos.manage')
  async upsert(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: ComboDto) {
    return this.saveCombo(companyId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('combos.manage')
  async remove(@CurrentTenant() companyId: string, @Param('id') id: string) {
    await this.prisma.combo.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    await this.prisma.combo.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
    return { id, deleted: true };
  }

  @Post(':id/calculate')
  @RequirePermissions('pricing.view')
  async calculate(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: { includeOptional?: boolean }) {
    const combo = await this.prisma.combo.findFirst({
      where: { id, companyId },
      include: { items: { include: { product: true } } },
    });
    if (!combo) throw new BadRequestException('Combo não encontrado');
    return this.pricing.calculate(
      combo.items.map((i) => ({
        unitPrice: i.product.salePrice,
        unitCost: i.product.totalCost,
        quantity: i.quantity,
        optional: i.optional,
      })),
      { comboPrice: combo.comboPrice, discountPercent: combo.discountPercent, includeOptional: body?.includeOptional },
    );
  }

  private async saveCombo(companyId: string, id: string | null, dto: ComboDto) {
    if (!dto.items?.length) throw new BadRequestException('Combo deve conter ao menos um item');
    const uniqueProductIds = [...new Set(dto.items.map((i) => i.productId))];
    if (!dto.anchorProductId) throw new BadRequestException('Defina o item âncora do combo.');
    if (!dto.items.some((i) => i.productId === dto.anchorProductId && !i.optional)) throw new BadRequestException('O item âncora deve ser um item fixo do combo.');
    const anchorProduct = await this.prisma.product.findFirst({
      where: { id: dto.anchorProductId, companyId, active: true, deletedAt: null },
      select: { category: { select: { name: true, type: true } } },
    });
    if (anchorProduct?.category?.type !== 'PRODUCT' || !/pizza/i.test(anchorProduct.category.name)) {
      throw new BadRequestException('O item principal fixo do combo deve ser uma pizza ativa.');
    }
    const optionalIds = new Set(dto.items.filter((i) => i.optional).map((i) => i.productId));
    for (const group of dto.choiceGroups ?? []) {
      if (!group.id || !group.name?.trim() || !Array.isArray(group.productIds) || !group.productIds.length) throw new BadRequestException('Cada grupo precisa de nome e ao menos uma opção.');
      const min = Math.max(0, Number(group.minSelect ?? (group.required ? 1 : 0)));
      const max = Math.max(min, Number(group.maxSelect ?? 1));
      if (group.productIds.some((pid) => !optionalIds.has(pid))) throw new BadRequestException(`As opções do grupo "${group.name}" devem ser itens opcionais cadastrados no combo.`);
      if (min > max || max > group.productIds.length) throw new BadRequestException(`Limites inválidos no grupo "${group.name}".`);
    }
    const beverageOptionIds = [...new Set((dto.choiceGroups ?? []).flatMap((group) => group.productIds))];
    if (beverageOptionIds.length) {
      const beverageOptions = await this.prisma.product.findMany({
        where: { id: { in: beverageOptionIds }, companyId, active: true, deletedAt: null },
        select: { id: true, category: { select: { name: true, type: true } } },
      });
      const validBeverageIds = new Set(
        beverageOptions
          .filter((product) => product.category?.type === 'PRODUCT' && /bebida|refrigerante/i.test(product.category.name))
          .map((product) => product.id),
      );
      if (validBeverageIds.size !== beverageOptionIds.length) {
        throw new BadRequestException('As opções de escolha do combo devem ser bebidas ou refrigerantes ativos.');
      }
    }

    const count = await this.prisma.product.count({ where: { id: { in: uniqueProductIds }, companyId, deletedAt: null } });
    if (count !== uniqueProductIds.length) throw new BadRequestException('Produto inválido no combo');

    const combo = await this.prisma.$transaction(async (tx) => {
      const existing = id ? await tx.combo.findFirst({ where: { id, companyId } }) : null;
      const base = {
        name: dto.name,
        description: dto.description ?? null,
        imageUrl: dto.imageUrl ?? null,
        comboPrice: dto.comboPrice ?? null,
        discountPercent: dto.discountPercent ?? 0,
        active: dto.active ?? true,
        ...(dto.channelPrices !== undefined ? { channelPrices: dto.channelPrices as never } : {}),
        anchorProductId: dto.anchorProductId ?? null,
        choiceGroupsJson: (dto.choiceGroups ?? []) as never,
      };
      let c;
      if (existing && id) {
        await tx.comboItem.deleteMany({ where: { comboId: id } });
        c = await tx.combo.update({ where: { id }, data: base });
      } else {
        c = await tx.combo.create({ data: { companyId, ...base } });
      }
      await tx.comboItem.createMany({
        data: dto.items.map((i) => ({
          companyId,
          comboId: c.id,
          productId: i.productId,
          quantity: i.quantity,
          optional: i.optional ?? false,
          priceDelta: i.priceDelta ?? 0,
        })),
      });
      return c;
    }, {
      // A gravação pode envolver consultas lentas no banco remoto do Render.
      // Mantém todas as alterações atômicas sem expirar no timeout padrão de 5s.
      maxWait: 10000,
      timeout: 20000,
    });

    return this.prisma.combo.findUniqueOrThrow({
      where: { id: combo.id },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, salePrice: true, imageUrl: true, active: true, available: true } },
          },
        },
      },
    });
  }
}

@Module({ imports: [PricingModule], controllers: [CombosController], providers: [ComboPricingService], exports: [ComboPricingService] })
export class CombosModule {}
