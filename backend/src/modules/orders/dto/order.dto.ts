import { IsArray, IsBoolean, IsDateString, IsEnum, IsInt, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class SelectedProductOptionDto {
  @IsString() optionId!: string;
  @IsOptional() @IsArray() @IsString({ each: true }) values?: string[];
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) quantity?: number;
}

export class ComboItemCustomizationDto {
  @IsString() productId!: string;
  @IsOptional() @IsString() variationId?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SelectedProductOptionDto)
  selectedOptions?: SelectedProductOptionDto[];
}

export class ComboGroupSelectionDto {
  @IsString() groupId!: string;
  @IsArray() @IsString({ each: true }) productIds!: string[];
}

export class OrderItemDto {
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() comboId?: string;
  @IsOptional() @IsEnum(['VALUE', 'PERCENT']) discountType?: 'VALUE' | 'PERCENT';
  @IsOptional() @IsString() variationId?: string;
  @IsOptional() @IsString() name?: string;
  @IsNumber() @Min(0.001) @Type(() => Number) quantity!: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) discount?: number;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) additions?: number;
  @IsOptional() @IsBoolean() halfAndHalf?: boolean;
  @IsOptional() @IsString() secondFlavorProductId?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SelectedProductOptionDto)
  selectedOptions?: SelectedProductOptionDto[];
  @IsOptional() @IsArray() @IsString({ each: true }) comboSelectedProductIds?: string[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ComboGroupSelectionDto) comboGroupSelections?: ComboGroupSelectionDto[];
  @IsOptional() @IsBoolean() wantsSache?: boolean;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ComboItemCustomizationDto)
  comboItemCustomizations?: ComboItemCustomizationDto[];
  @IsOptional() customization?: unknown;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class CreateOrderDto {
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() orderType?: 'DELIVERY' | 'PICKUP';
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) orderDiscount?: number;
  @IsOptional() @IsEnum(['VALUE', 'PERCENT']) orderDiscountType?: 'VALUE' | 'PERCENT';
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) deliveryFee?: number;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @IsString() @MaxLength(64) couponCode?: string;
  @IsOptional() @IsString() @MaxLength(120) utmSource?: string;
  @IsOptional() @IsString() @MaxLength(120) utmMedium?: string;
  @IsOptional() @IsString() @MaxLength(160) utmCampaign?: string;
  @IsOptional() @IsString() @MaxLength(160) utmContent?: string;
  @IsOptional() @IsString() @MaxLength(160) utmTerm?: string;
  @IsOptional() @IsString() @MaxLength(500) deliveryInstructions?: string;
  @IsOptional() deliveryAddress?: unknown;
  @IsOptional() @IsString() estimatedDeliveryAt?: string;
  @IsOptional() @IsString() cashSessionId?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsDateString() createdAt?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemDto) items!: OrderItemDto[];
}

export class UpdateOrderStatusDto {
  @IsString() status!: string;
}
