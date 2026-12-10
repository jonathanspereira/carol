import { BadRequestException, Body, ConflictException, Controller, Delete, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CouponType, Prisma } from '@prisma/client';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { PrismaService } from '../../database/prisma.service';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

class CreateCouponDto {
  @IsString() @MinLength(2) @MaxLength(64) code!: string;
  @IsOptional() @IsString() @MaxLength(160) name?: string;
  @IsOptional() @IsEnum(['VALUE', 'PERCENT']) type?: CouponType;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) value?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() expiresAt?: string | null;
}

class UpdateCouponDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(64) code?: string;
  @IsOptional() @IsString() @MaxLength(160) name?: string | null;
  @IsOptional() @IsEnum(['VALUE', 'PERCENT']) type?: CouponType;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) value?: number;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() expiresAt?: string | null;
}

function sanitizeValue(type: CouponType, value: number | undefined): number { const v = Number(value ?? 0); if (!Number.isFinite(v) || v < 0) throw new BadRequestException('Valor do cupom inválido'); if (type === 'PERCENT' && v > 100) throw new BadRequestException('Cupom percentual não pode exceder 100%'); return v; }
function parseExpires(raw: string | null | undefined): Date | null | undefined { if (raw === undefined) return undefined; if (raw === null || raw === '') return null; const d = new Date(raw); if (Number.isNaN(d.getTime())) throw new BadRequestException('Data de expiração inválida'); return d; }

@ApiTags('coupons')
@Controller('coupons')
class CouponsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() @RequirePermissions('orders.view') list(@CurrentTenant() companyId: string) { return this.prisma.coupon.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' } }); }

  @Post() @RequirePermissions('pricing.manage') async create(@CurrentTenant() companyId: string, @Body() dto: CreateCouponDto) {
    const code = normalizeCouponCode(dto.code ?? ''); if (!code) throw new BadRequestException('Código do cupom é obrigatório'); if (code.length < 2) throw new BadRequestException('Código do cupom muito curto');
    const type = dto.type ?? 'VALUE';
    try {
      return await this.prisma.coupon.create({ data: { companyId, code, name: dto.name?.trim() || null, type, value: sanitizeValue(type, dto.value), active: dto.active ?? true, expiresAt: parseExpires(dto.expiresAt) ?? null } });
    } catch (e) { if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Já existe um cupom com este código'); throw e; }
  }

  @Patch(':id') @RequirePermissions('pricing.manage') async update(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: UpdateCouponDto) {
    const current = await this.prisma.coupon.findFirst({ where: { id, companyId } }); if (!current) throw new BadRequestException('Cupom não encontrado');
    const type = dto.type ?? current.type;
    const data: Prisma.CouponUpdateInput = {};
    if (dto.code !== undefined) { const code = normalizeCouponCode(dto.code); if (!code) throw new BadRequestException('Código do cupom é obrigatório'); data.code = code; }
    if (dto.name !== undefined) data.name = dto.name?.trim() || null;
    if (dto.type !== undefined) data.type = type;
    if (dto.value !== undefined) data.value = sanitizeValue(type, dto.value); else if (dto.type === 'PERCENT' && Number(current.value) > 100) data.value = 100;
    if (dto.active !== undefined) data.active = dto.active;
    if (dto.expiresAt !== undefined) data.expiresAt = parseExpires(dto.expiresAt) ?? null;
    try { return await this.prisma.coupon.update({ where: { id }, data }); } catch (e) { if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Já existe um cupom com este código'); throw e; }
  }

  @Delete(':id') @RequirePermissions('pricing.manage') async remove(@CurrentTenant() companyId: string, @Param('id') id: string) { const r = await this.prisma.coupon.deleteMany({ where: { id, companyId } }); return { id, deleted: r.count > 0 }; }
}

@Module({ controllers: [CouponsController], providers: [] }) export class CouponsModule {}
