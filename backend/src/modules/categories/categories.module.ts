import { BadRequestException, Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
class CategoryDto {
  @IsString() name!: string;
  @IsOptional() @IsString() color?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsIn(['PRODUCT', 'INGREDIENT']) type?: 'PRODUCT' | 'INGREDIENT';
  @IsOptional() @IsInt() @Type(() => Number) sortOrder?: number;
}
class ReorderCategoriesDto { @IsArray() @IsString({ each: true }) categoryIds!: string[]; @IsOptional() @IsIn(['PRODUCT', 'INGREDIENT']) type?: 'PRODUCT' | 'INGREDIENT'; }
@ApiTags('categories')
@Controller('categories')
class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}
  @Get()
  list(@CurrentTenant() companyId: string, @Query('type') type?: string) {
    const categoryType = type === 'INGREDIENT' ? 'INGREDIENT' : 'PRODUCT';
    return this.prisma.category.findMany({
      where: { companyId, type: categoryType, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }
  @Post()
  @RequirePermissions('products.edit')
  async create(@CurrentTenant() companyId: string, @Body() dto: CategoryDto) {
    const name = dto.name.trim().replace(/\s+/g, ' ');
    if (!name) throw new BadRequestException('Informe o nome da categoria.');
    const type = dto.type ?? 'PRODUCT';
    const existing = await this.prisma.category.findFirst({
      where: { companyId, type, name: { equals: name, mode: 'insensitive' } },
    });
    if (existing) {
      if (existing.deletedAt) return this.prisma.category.update({ where: { id: existing.id }, data: { name, color: dto.color, active: dto.active ?? true, deletedAt: null } });
      throw new BadRequestException(`Já existe uma categoria de ${type === 'INGREDIENT' ? 'insumos' : 'produtos'} chamada "${existing.name}".`);
    }
    const last = await this.prisma.category.findFirst({ where: { companyId, type, deletedAt: null }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
    return this.prisma.category.create({ data: { companyId, name, type, color: dto.color, active: dto.active ?? true, sortOrder: dto.sortOrder ?? (last?.sortOrder ?? -1) + 1 } });
  }
  @Patch('reorder')
  @RequirePermissions('products.edit')
  async reorder(@CurrentTenant() companyId: string, @Body() dto: ReorderCategoriesDto) {
    const categories = await this.prisma.category.findMany({ where: { companyId, type: dto.type ?? 'PRODUCT', id: { in: dto.categoryIds }, deletedAt: null }, select: { id: true } });
    if (categories.length !== dto.categoryIds.length) throw new BadRequestException('A lista contém categorias inválidas.');
    await this.prisma.$transaction(dto.categoryIds.map((id, index) => this.prisma.category.updateMany({ where: { id, companyId, type: dto.type ?? 'PRODUCT' }, data: { sortOrder: index } })));
    return { updated: true };
  }
  @Patch(':id')
  @RequirePermissions('products.edit')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<CategoryDto>) {
    const current = await this.prisma.category.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    if (dto.name) {
      const name = dto.name.trim().replace(/\s+/g, ' ');
      const duplicate = await this.prisma.category.findFirst({ where: { companyId, type: current.type, id: { not: id }, deletedAt: null, name: { equals: name, mode: 'insensitive' } } });
      if (duplicate) throw new BadRequestException(`Já existe uma categoria chamada "${duplicate.name}".`);
      dto.name = name;
    }
    return this.prisma.category.update({ where: { id }, data: { name: dto.name, color: dto.color, active: dto.active, sortOrder: dto.sortOrder } });
  }
  @Delete(':id')
  @RequirePermissions('products.edit')
  async remove(@CurrentTenant() companyId: string, @Param('id') id: string) {
    await this.prisma.category.findFirstOrThrow({ where: { id, companyId } });
    await this.prisma.category.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
    return { id, deleted: true };
  }
}
@Module({ controllers: [CategoriesController] })
export class CategoriesModule {}
