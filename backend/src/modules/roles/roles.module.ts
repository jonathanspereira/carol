import { BadRequestException, Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

class CreateRoleDto { @IsString() name!: string; @IsString() slug!: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsArray() permissions?: string[]; }
class UpdateRolePermissionsDto { @IsArray() permissions!: string[]; @IsOptional() @IsBoolean() active?: boolean; }

@ApiTags('roles')
@Controller('roles')
class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('roles.manage')
  list(@CurrentTenant() companyId: string) {
    return this.prisma.role.findMany({ where: { companyId }, include: { permissions: { include: { permission: true } } }, orderBy: { name: 'asc' } });
  }

  @Post()
  @RequirePermissions('roles.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: CreateRoleDto) {
    const role = await this.prisma.role.create({ data: { companyId, name: dto.name, slug: dto.slug.toUpperCase(), description: dto.description } });
    if (dto.permissions?.length) await this.setPermissions(role.id, dto.permissions);
    return role;
  }

  @Patch(':id/permissions')
  @RequirePermissions('roles.manage')
  async updatePermissions(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: UpdateRolePermissionsDto) {
    const role = await this.prisma.role.findFirst({ where: { id, companyId } });
    if (!role) throw new BadRequestException('Papel não encontrado');
    await this.setPermissions(id, dto.permissions);
    return { id, updated: true };
  }

  private async setPermissions(roleId: string, keys: string[]): Promise<void> {
    const perms = await this.prisma.permission.findMany({ where: { key: { in: keys } } });
    await this.prisma.rolePermission.deleteMany({ where: { roleId } });
    await this.prisma.rolePermission.createMany({ data: perms.map((p) => ({ roleId, permissionId: p.id })) });
  }
}

@Module({ controllers: [RolesController] })
export class RolesModule {}
