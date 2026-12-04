import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';
import { PricingModule } from '../pricing/pricing.module';
import { ProductsService } from './products.service';

class ProductDto {
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() categoryId?: string;
  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsString() barcode?: string;
  @IsNumber() @Type(() => Number) salePrice!: number;
  @IsOptional() @IsNumber() @Type(() => Number) costPrice?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
  @IsOptional() @IsBoolean() trackStock?: boolean;
  @IsOptional() @IsBoolean() supportsHalfAndHalf?: boolean;
  @IsOptional() @IsBoolean() allowsAddons?: boolean;
  @IsOptional() @IsNumber() @Type(() => Number) profitMarginPercent?: number;
}

@ApiTags('products')
@Controller('products')
class ProductsController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions('products.view')
  async list(@CurrentTenant() companyId: string, @Query() q: { page?: string; pageSize?: string; search?: string; categoryId?: string; active?: string }) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const where = {
      companyId, deletedAt: null,
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.active !== undefined ? { active: q.active === 'true' } : {}),
      ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' as const } }, { sku: { contains: q.search } }, { barcode: { contains: q.search } }] } : {})
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { name: 'asc' }, include: { category: true, variations: true } }),
      this.prisma.product.count({ where })
    ]);
    return buildPaginated(data, total, page, pageSize);
  }

  @Get(':id')
  @RequirePermissions('products.view')
  get(@CurrentTenant() companyId: string, @Param('id') id: string) {
    return this.prisma.product.findFirstOrThrow({ where: { id, companyId, deletedAt: null }, include: { category: true, variations: true, options: true, recipe: { include: { items: true } } } });
  }

  @Post()
  @RequirePermissions('products.create')
  async create(@CurrentTenant() companyId: string, @Body() dto: ProductDto) {
    const product = await this.prisma.product.create({ data: { companyId, ...dto, salePrice: dto.salePrice, costPrice: dto.costPrice ?? 0 } });
    await this.products.recomputeCost(companyId, product.id);
    return this.prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  }

  @Patch(':id')
  @RequirePermissions('products.edit')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<ProductDto>) {
    await this.prisma.product.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    await this.prisma.product.update({ where: { id }, data: { ...dto } });
    await this.products.recomputeCost(companyId, id);
    return this.prisma.product.findUniqueOrThrow({ where: { id } });
  }

  @Delete(':id')
  @RequirePermissions('products.delete')
  async remove(@CurrentTenant() companyId: string, @Param('id') id: string) {
    await this.prisma.product.findFirstOrThrow({ where: { id, companyId } });
    await this.prisma.product.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
    return { id, deleted: true };
  }
}

@Module({ imports: [PricingModule], controllers: [ProductsController], providers: [ProductsService], exports: [ProductsService] })
export class ProductsModule {}
