import { Body, Controller, Delete, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';

class AddressDto {
  @IsString() street!: string;
  @IsOptional() @IsString() number?: string;
  @IsOptional() @IsString() complement?: string;
  @IsOptional() @IsString() neighborhood?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() state?: string;
  @IsOptional() @IsString() postalCode?: string;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() label?: string;
}
class CustomerDto {
  @IsString() name!: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() cpf?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @ValidateNested({ each: true }) @Type(() => AddressDto) addresses?: AddressDto[];
}

@ApiTags('customers')
@Controller('customers')
class CustomersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('customers.view')
  async list(@CurrentTenant() companyId: string, @Query() q: { page?: string; pageSize?: string; search?: string }) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const search = q.search?.trim();
    const where = {
      companyId, deletedAt: null,
      ...(search ? { OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { phone: { contains: search } },
        { email: { contains: search, mode: 'insensitive' as const } },
        { cpf: { contains: search.replace(/\D/g, '') } }
      ] } : {})
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { name: 'asc' }, include: { addresses: true } }),
      this.prisma.customer.count({ where })
    ]);
    return buildPaginated(data, total, page, pageSize);
  }

  @Get(':id')
  @RequirePermissions('customers.view')
  async get(@CurrentTenant() companyId: string, @Param('id') id: string) {
    return this.prisma.customer.findFirstOrThrow({ where: { id, companyId, deletedAt: null }, include: { addresses: true, orders: { take: 20, orderBy: { createdAt: 'desc' } } } });
  }

  @Post()
  @RequirePermissions('customers.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: CustomerDto) {
    return this.prisma.customer.create({
      data: { companyId, name: dto.name, phone: dto.phone, email: dto.email, cpf: dto.cpf, notes: dto.notes, active: dto.active ?? true,
        addresses: { create: (dto.addresses ?? []).map((a) => ({ ...a, companyId })) } },
      include: { addresses: true }
    });
  }

  @Patch(':id')
  @RequirePermissions('customers.manage')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: Partial<CustomerDto>) {
    await this.prisma.customer.findFirstOrThrow({ where: { id, companyId, deletedAt: null } });
    return this.prisma.customer.update({ where: { id }, data: { name: dto.name, phone: dto.phone, email: dto.email, cpf: dto.cpf, notes: dto.notes, active: dto.active }, include: { addresses: true } });
  }

  @Delete(':id')
  @RequirePermissions('customers.manage')
  async remove(@CurrentTenant() companyId: string, @Param('id') id: string) {
    await this.prisma.customer.findFirstOrThrow({ where: { id, companyId } });
    await this.prisma.customer.update({ where: { id }, data: { deletedAt: new Date(), active: false } });
    return { id, deleted: true };
  }
}

@Module({ controllers: [CustomersController] })
export class CustomersModule {}
