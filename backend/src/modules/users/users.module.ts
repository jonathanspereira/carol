import { BadRequestException, Body, ConflictException, Controller, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { PrismaService } from '../../database/prisma.service';
import { AuthService } from '../auth/services/auth.service';
import { AuthModule } from '../auth/auth.module';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { normalizePagination, buildPaginated } from '../../common/utils/pagination';

class CreateUserDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsEmail() email!: string;
  @IsString() @MinLength(8) password!: string;
  @IsOptional() @IsString() roleSlug?: string;
}
class UpdateUserDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() roleSlug?: string;
}

@ApiTags('users')
@Controller('users')
class UsersController {
  constructor(private readonly prisma: PrismaService, private readonly auth: AuthService) {}

  @Get()
  @RequirePermissions('users.manage')
  async list(@CurrentTenant() companyId: string, @Query() q: { page?: string; pageSize?: string; search?: string }) {
    const { page, pageSize } = normalizePagination({ page: Number(q.page), pageSize: Number(q.pageSize) });
    const where = {
      companyId,
      deletedAt: null,
      ...(q.search ? { OR: [{ name: { contains: q.search, mode: 'insensitive' as const } }, { email: { contains: q.search, mode: 'insensitive' as const } }] } : {})
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({ where, skip: (page - 1) * pageSize, take: pageSize, orderBy: { createdAt: 'desc' }, include: { roles: { include: { role: true } } } }),
      this.prisma.user.count({ where })
    ]);
    return buildPaginated(data.map((u) => ({ id: u.id, name: u.name, email: u.email, active: u.active, roles: u.roles.map((r) => r.role.slug), createdAt: u.createdAt })), total, page, pageSize);
  }

  @Post()
  @RequirePermissions('users.manage')
  async create(@CurrentTenant() companyId: string, @Body() dto: CreateUserDto) {
    const email = dto.email.toLowerCase().trim();
    const exists = await this.prisma.user.findFirst({ where: { companyId, email } });
    if (exists) throw new ConflictException('E-mail já cadastrado na empresa');
    const passwordHash = await this.auth.hashPassword(dto.password);
    const user = await this.prisma.user.create({ data: { companyId, name: dto.name, email, passwordHash } });
    if (dto.roleSlug) await this.assignRole(user.id, companyId, dto.roleSlug);
    return { id: user.id, name: user.name, email: user.email, active: user.active };
  }

  @Patch(':id')
  @RequirePermissions('users.manage')
  async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    const user = await this.prisma.user.findFirst({ where: { id, companyId, deletedAt: null } });
    if (!user) throw new BadRequestException('Usuário não encontrado');
    await this.prisma.user.update({ where: { id }, data: { name: dto.name ?? user.name, active: dto.active ?? user.active } });
    if (dto.roleSlug) await this.assignRole(id, companyId, dto.roleSlug);
    return { id, updated: true };
  }

  @Patch(':id/deactivate')
  @RequirePermissions('users.manage')
  async deactivate(@CurrentTenant() companyId: string, @Param('id') id: string) {
    const res = await this.prisma.user.updateMany({ where: { id, companyId }, data: { active: false } });
    await this.prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    return { id, active: false, affected: res.count };
  }

  private async assignRole(userId: string, companyId: string, slug: string): Promise<void> {
    const role = await this.prisma.role.findFirst({ where: { companyId, slug } });
    if (!role) throw new BadRequestException(`Papel não encontrado: ${slug}`);
    await this.prisma.userRole.deleteMany({ where: { userId } });
    await this.prisma.userRole.create({ data: { userId, roleId: role.id } });
  }
}

@Module({ imports: [AuthModule], controllers: [UsersController] })
export class UsersModule {}
