import { BadRequestException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const RESERVED_PUBLIC_SLUGS = new Set([
  'api',
  'admin',
  'login',
  'register',
  'cardapio',
  'public',
  'health',
  'docs',
  'settings',
  'orders',
  'products',
  'combos',
  'customers',
  'dashboard',
  'auth',
  'pedido',
]);

export function normalizePublicSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function validatePublicSlugOrThrow(slug: string): string {
  const normalized = normalizePublicSlug(slug);
  if (normalized.length < 3 || normalized.length > 80) {
    throw new BadRequestException('Slug público deve ter entre 3 e 80 caracteres (letras minúsculas, números e hífens).');
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    throw new BadRequestException('Slug público inválido. Use apenas letras minúsculas, números e hífens.');
  }
  if (RESERVED_PUBLIC_SLUGS.has(normalized)) {
    throw new BadRequestException('Este slug é reservado e não pode ser utilizado.');
  }
  return normalized;
}

export class UpdateSettingsDto {
  @IsOptional() @IsString() @MaxLength(160) businessName?: string;
  @IsOptional() @IsString() @MaxLength(20) cnpj?: string;
  @IsOptional() @IsEmail() @MaxLength(160) email?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(7_000_000) logoUrl?: string;
  @IsOptional() @IsString() @MaxLength(10) currency?: string;
  @IsOptional() @IsString() @MaxLength(60) timezone?: string;
  @IsOptional() @IsString() @MaxLength(20) locale?: string;

  @IsOptional() businessHoursJson?: unknown;
  @IsOptional() @IsString() @MaxLength(77) pixKey?: string | null;
  @IsOptional() @IsString() @MaxLength(25) pixMerchantName?: string | null;
  @IsOptional() @IsString() @MaxLength(15) pixMerchantCity?: string | null;
  @IsOptional() closedDatesJson?: unknown;
  @IsOptional() paymentMethodsJson?: unknown;

  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) taxRatePercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) defaultProfitMarginPercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) indirectCostPercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) fixedCostAllocationPercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) gasElectricityAllocation?: number;
  @IsOptional() @IsString() gasElectricityAllocationMode?: string;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) laborCostPercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) desiredMonthlyProLabore?: number;
  @IsOptional() @IsNumber() @Min(0.01) @Type(() => Number) monthlyWorkingHours?: number;
  @IsOptional() @IsString() @MaxLength(10) orderNumberPrefix?: string;
  @IsOptional() @IsString() deductInventoryOnStatus?: string;
  @IsOptional() @IsBoolean() allowNegativeStock?: boolean;

  // Public online menu configuration
  @IsOptional() @IsBoolean() publicMenuEnabled?: boolean;
  @IsOptional() @IsString() @MaxLength(100) publicMenuSlug?: string | null;
  @IsOptional() @IsString() @MaxLength(7_000_000) bannerUrl?: string | null;
  @IsOptional() @IsString() @MaxLength(600) publicDescription?: string | null;
  @IsOptional() @IsString() @MaxLength(30) contactPhone?: string | null;
  @IsOptional() @IsString() @MaxLength(30) whatsappNumber?: string | null;
  @IsOptional() @IsString() @MaxLength(300) publicAddress?: string | null;
  @IsOptional() @IsBoolean() deliveryEnabled?: boolean;
  @IsOptional() @IsBoolean() pickupEnabled?: boolean;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) minimumOrderAmount?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) defaultDeliveryFee?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) freeDeliveryThreshold?: number | null;
  @IsOptional() deliveryAreasJson?: unknown;
  @IsOptional() @IsInt() @Min(1) @Max(480) @Type(() => Number) estimatedPrepMinutes?: number;
  @IsOptional() @IsBoolean() acceptingPublicOrders?: boolean;
}
