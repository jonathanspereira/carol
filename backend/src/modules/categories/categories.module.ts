import { Body, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

class CategoryDto { @IsString() name!: string; @IsOptional() @IsString() color?: string; @IsOptional() @IsBoolean() active?: boolean; }

@ApiTags('categories')
@Controller('categories')
class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  list(@CurrentTenant() companyId: string) {
    return this.prisma.category.findMany({ where: { companyId, deletedAt: null }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  }

  @Post()
  @RequirePermissions('products.edit')
  create(@CurrentTenant() companyId: string, @Body() dto: CategoryDto) {
    return this.prisma.category.create({ data: { companyId, name: dto.name, color: dto.color, active: dto.active ?? true } });
  }

  @Patch(':id')
  @RequirePermissions('products.edit')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<CategoryDto>) {
    await this.prisma.category.findFirstOrThrow({ where: { id, companyId } });
    return this.prisma.category.update({ where: { id }, data: { name: dto.name, color: dto.color, active: dto.active } });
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
