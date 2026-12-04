import { IsArray, IsBoolean, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class OrderItemDto {
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() variationId?: string;
  @IsOptional() @IsString() name?: string;
  @IsNumber() @Type(() => Number) quantity!: number;
  @IsOptional() @IsNumber() @Type(() => Number) discount?: number;
  @IsOptional() @IsNumber() @Type(() => Number) additions?: number;
  @IsOptional() @IsBoolean() halfAndHalf?: boolean;
  @IsOptional() @IsString() secondFlavorProductId?: string;
  @IsOptional() customization?: unknown;
  @IsOptional() @IsString() notes?: string;
}

export class CreateOrderDto {
  @IsOptional() @IsString() customerId?: string;
  @IsOptional() @IsString() orderType?: 'DELIVERY' | 'PICKUP';
  @IsOptional() @IsNumber() @Type(() => Number) orderDiscount?: number;
  @IsOptional() @IsNumber() @Type(() => Number) deliveryFee?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsString() deliveryInstructions?: string;
  @IsOptional() deliveryAddress?: unknown;
  @IsOptional() @IsString() estimatedDeliveryAt?: string;
  @IsOptional() @IsString() cashSessionId?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() status?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => OrderItemDto) items!: OrderItemDto[];
}

export class UpdateOrderStatusDto { @IsString() status!: string; }
