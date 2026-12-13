import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';
import { PricingModule } from '../pricing/pricing.module';
import { ProductsService } from './products.service';

class ProductDto {
  @IsString() name!: string;
  @IsOptional() @IsString() description?: string | null;
  @IsOptional() @IsString() categoryId?: string | null;
  @IsOptional() @IsString() imageUrl?: string | null;
  @IsOptional() @IsString() sku?: string | null;
  @IsOptional() @IsString() barcode?: string | null;
  @IsNumber() @Type(() => Number) salePrice!: number;
  @IsOptional() channelPrices?: Prisma.InputJsonValue;
  @IsOptional() @IsNumber() @Type(() => Number) costPrice?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() available?: boolean;
  @IsOptional() @IsBoolean() trackStock?: boolean;
  @IsOptional() @IsBoolean() supportsHalfAndHalf?: boolean;
  @IsOptional() @IsBoolean() allowsAddons?: boolean;
  @IsOptional() @IsNumber() @Type(() => Number) profitMarginPercent?: number;
}

class ReorderProductsDto { @IsArray() @IsString({ each: true }) productIds!: string[]; }

class ProductVariationDto {
  @IsString() name!: string;
  @IsString() value!: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @IsNumber() @Type(() => Number) priceDelta?: number;
  @IsOptional() @IsNumber() @Type(() => Number) costDelta?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class ProductOptionDto {
  @IsString() name!: string;
  @IsOptional() @IsString() type?: string;
  @IsOptional() @IsNumber() @Type(() => Number) priceDelta?: number;
  @IsOptional() @IsNumber() @Type(() => Number) costDelta?: number;
  @IsOptional() valuesJson?: unknown;
  @IsOptional() @IsString() addonProductId?: string | null;
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsInt() @Min(0) @Type(() => Number) minSelect?: number;
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) maxSelect?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

@ApiTags('products')
@Controller('products')
class ProductsController {
  constructor(private readonly prisma: PrismaService, private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions('products.view')
  async list(
    @CurrentTenant() companyId: string,
    @Query() q: { page?: string; pageSize?: string; search?: string; categoryId?: string; active?: string },
  ) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const where = {
      companyId,
      deletedAt: null,
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.active !== undefined ? { active: q.active === 'true' } : {}),
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' as const } },
              { sku: { contains: q.search } },
              { barcode: { contains: q.search } },
            ],
          }
        : {}),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: { category: true, variations: true, options: true },
      }),
      this.prisma.product.count({ where }),
    ]);
    return buildPaginated(data, total, page, pageSize);
  }

  @Patch('reorder')
  @RequirePermissions('products.edit')
  async reorder(@CurrentTenant() companyId: string, @Body() dto: ReorderProductsDto) {
    const products = await this.prisma.product.findMany({ where: { companyId, id: { in: dto.productIds }, deletedAt: null }, select: { id: true } });
    if (products.length !== dto.productIds.length) throw new BadRequestException('A lista contém produtos inválidos.');
    await this.prisma.$transaction(dto.productIds.map((id, index) => this.prisma.product.updateMany({ where: { id, companyId }, data: { sortOrder: index } })));
    return { updated: true };
  }

  @Post('upload-image')
  @RequirePermissions('products.edit')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  async uploadImage(
    @CurrentTenant() companyId: string,
    @UploadedFile() file?: { buffer: Buffer; mimetype: string; size: number },
  ) {
    if (!file) throw new BadRequestException('Selecione uma imagem para enviar.');
    const allowedTypes: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
    const extension = allowedTypes[file.mimetype];
    if (!extension) throw new BadRequestException('Formato inválido. Envie JPG, PNG ou WEBP.');
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException('A imagem deve ter no máximo 5 MB.');
    const storageUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';
    if (!storageUrl || !serviceKey) throw new BadRequestException('Armazenamento de imagens não configurado no servidor.');
    const objectPath = `${companyId}/${randomUUID()}.${extension}`;
    const response = await fetch(`${storageUrl}/storage/v1/object/${bucket}/${objectPath}`, {
      method: 'POST',
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': file.mimetype, 'x-upsert': 'false' },
      body: file.buffer,
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new BadRequestException(`Não foi possível salvar a imagem no armazenamento: ${detail.slice(0, 300)}`);
    }
    return { imageUrl: `${storageUrl}/storage/v1/object/public/${bucket}/${objectPath}` };
  }

  @Get(':id')
  @RequirePermissions('products.view')
  get(@CurrentTenant() companyId: string, @Param('id') id: string) {
    return this.prisma.product.findFirstOrThrow({
      where: { id, companyId, deletedAt: null },
      include: { category: true, variations: true, options: true, recipe: { include: { items: true } } },
    });
  }

  @Post()
  @RequirePermissions('products.create')
  async create(@CurrentTenant() companyId: string, @Body() dto: ProductDto) {
    if (dto.categoryId) {
      await this.prisma.category.findFirstOrThrow({ where: { id: dto.categoryId, companyId, type: 'PRODUCT', deletedAt: null } });
    }
    const lastProduct = await this.prisma.product.findFirst({ where: { companyId, deletedAt: null }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
    const product = await this.prisma.product.create({
      data: { companyId, ...dto, sortOrder: (lastProduct?.sortOrder ?? -1) + 1, channelPrices: dto.channelPrices as never, salePrice: dto.salePrice, costPrice: dto.costPrice ?? 0 },
    });
    await this.products.recomputeCost(companyId, product.id);
    return this.prisma.product.findUniqueOrThrow({ where: { id: product.id } });
  }

  @Patch(':id')
  @RequirePermissions('products.edit')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<ProductDto>) {
    await this.prisma.product.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    if (dto.categoryId) {
      await this.prisma.category.findFirstOrThrow({ where: { id: dto.categoryId, companyId, type: 'PRODUCT', deletedAt: null } });
    }
    const { channelPrices, ...productFields } = dto;
    const updateData: Prisma.ProductUncheckedUpdateInput = {
      ...productFields,
      ...(channelPrices !== undefined ? { channelPrices: channelPrices as Prisma.InputJsonValue } : {}),
    };
    await this.prisma.product.update({ where: { id }, data: updateData });
    await this.products.recomputeCost(companyId, id);
    return this.prisma.product.findUniqueOrThrow({
      where: { id },
      include: { category: true, variations: true, options: true, recipe: { include: { items: true } } },
    });
  }

  @Post(':id/variations')
  @RequirePermissions('products.edit')
  async addVariation(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: ProductVariationDto) {
    await this.prisma.product.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    return this.prisma.productVariation.create({
      data: {
        companyId,
        productId: id,
        name: body.name,
        value: body.value,
        sku: body.sku,
        priceDelta: body.priceDelta ?? 0,
        costDelta: body.costDelta ?? 0,
        active: body.active ?? true,
      },
    });
  }

  @Delete(':id/variations/:variationId')
  @RequirePermissions('products.edit')
  async removeVariation(
    @CurrentTenant() companyId: string,
    @Param('id') id: string,
    @Param('variationId') variationId: string,
  ) {
    await this.prisma.productVariation.findFirstOrThrow({ where: { id: variationId, productId: id, companyId } });
    await this.prisma.productVariation.delete({ where: { id: variationId } });
    return { id: variationId, deleted: true };
  }

  @Post(':id/options')
  @RequirePermissions('products.edit')
  async addOption(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() body: ProductOptionDto) {
    await this.prisma.product.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    const option = await this.prisma.productOption.create({
      data: {
        companyId,
        productId: id,
        name: body.name,
        type: (body.type as never) ?? 'ADDON',
        priceDelta: body.priceDelta ?? 0,
        costDelta: body.costDelta ?? 0,
        valuesJson: (body.valuesJson ?? undefined) as never,
        addonProductId: body.addonProductId ?? null,
        required: body.required ?? false,
        minSelect: body.minSelect ?? (body.required ? 1 : 0),
        maxSelect: body.maxSelect ?? 1,
        active: body.active ?? true,
      },
    });
    await this.products.recomputeCost(companyId, id);
    return option;
  }

  @Patch(':id/options/:optionId')
  @RequirePermissions('products.edit')
  async updateOption(
    @CurrentTenant() companyId: string,
    @Param('id') id: string,
    @Param('optionId') optionId: string,
    @Body() body: Partial<ProductOptionDto>,
  ) {
    await this.prisma.productOption.findFirstOrThrow({ where: { id: optionId, productId: id, companyId } });
    return this.prisma.productOption.update({
      where: { id: optionId },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.type !== undefined ? { type: body.type as never } : {}),
        ...(body.priceDelta !== undefined ? { priceDelta: body.priceDelta } : {}),
        ...(body.costDelta !== undefined ? { costDelta: body.costDelta } : {}),
        ...(body.valuesJson !== undefined ? { valuesJson: body.valuesJson as never } : {}),
        ...(body.required !== undefined ? { required: body.required } : {}),
        ...(body.minSelect !== undefined ? { minSelect: body.minSelect } : {}),
        ...(body.maxSelect !== undefined ? { maxSelect: body.maxSelect } : {}),
        ...(body.active !== undefined ? { active: body.active } : {}),
      },
    });
  }

  @Delete(':id/options/:optionId')
  @RequirePermissions('products.edit')
  async removeOption(
    @CurrentTenant() companyId: string,
    @Param('id') id: string,
    @Param('optionId') optionId: string,
  ) {
    await this.prisma.productOption.findFirstOrThrow({ where: { id: optionId, productId: id, companyId } });
    await this.prisma.productOption.delete({ where: { id: optionId } });
    return { id: optionId, deleted: true };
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
