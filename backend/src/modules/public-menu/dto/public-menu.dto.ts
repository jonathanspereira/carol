import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';
import { ComboGroupSelectionDto, ComboItemCustomizationDto, SelectedProductOptionDto } from '../../orders/dto/order.dto';

export class PublicOrderItemDto {
  @IsOptional() @IsString() productId?: string;
  @IsOptional() @IsString() comboId?: string;
  @IsOptional() @IsString() variationId?: string;
  @IsNumber() @Min(1) @Type(() => Number) quantity!: number;
  @IsOptional() @IsBoolean() halfAndHalf?: boolean;
  @IsOptional() @IsString() secondFlavorProductId?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SelectedProductOptionDto)
  selectedOptions?: SelectedProductOptionDto[];
  @IsOptional() @IsArray() @IsString({ each: true }) comboSelectedProductIds?: string[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ComboGroupSelectionDto) comboGroupSelections?: ComboGroupSelectionDto[];
  @IsOptional() @IsBoolean() wantsSache?: boolean;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ComboItemCustomizationDto)
  comboItemCustomizations?: ComboItemCustomizationDto[];
  @IsOptional() @IsString() @MaxLength(300) notes?: string;
}

export class PublicQuoteDto {
  @IsEnum(['DELIVERY', 'PICKUP']) orderType!: 'DELIVERY' | 'PICKUP';
  @IsOptional() @IsString() @MaxLength(120) neighborhood?: string;
  @IsOptional() @IsString() @MaxLength(64) couponCode?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PublicOrderItemDto)
  items!: PublicOrderItemDto[];
}

export class PublicDeliveryAddressDto {
  @IsOptional() @IsString() @MaxLength(20) postalCode?: string;
  @IsString() @MinLength(2) @MaxLength(200) street!: string;
  @IsOptional() @IsString() @MaxLength(30) number?: string;
  @IsString() @MinLength(2) @MaxLength(120) neighborhood!: string;
  @IsOptional() @IsString() @MaxLength(120) complement?: string;
  @IsOptional() @IsString() @MaxLength(120) city?: string;
  @IsOptional() @IsString() @MaxLength(20) state?: string;
  @IsOptional() @IsString() @MaxLength(200) reference?: string;
}

export class PublicCreateOrderDto {
  @IsString() @MinLength(2) @MaxLength(120) customerName!: string;
  @IsString() @MinLength(8) @MaxLength(25) customerPhone!: string;
  @IsOptional() @IsEmail() @MaxLength(160) customerEmail?: string;
  @IsEnum(['DELIVERY', 'PICKUP']) orderType!: 'DELIVERY' | 'PICKUP';
  @IsOptional()
  @ValidateNested()
  @Type(() => PublicDeliveryAddressDto)
  deliveryAddress?: PublicDeliveryAddressDto;
  @IsOptional() @IsString() @MaxLength(400) deliveryInstructions?: string;
  @IsEnum(PaymentMethod) paymentMethod!: PaymentMethod;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) changeFor?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsString() @MaxLength(64) couponCode?: string;
  @IsOptional() @IsString() @MaxLength(120) utmSource?: string;
  @IsOptional() @IsString() @MaxLength(120) utmMedium?: string;
  @IsOptional() @IsString() @MaxLength(160) utmCampaign?: string;
  @IsOptional() @IsString() @MaxLength(160) utmContent?: string;
  @IsOptional() @IsString() @MaxLength(160) utmTerm?: string;
  // snake_case aliases for UTM capture from query params
  @IsOptional() @IsString() @MaxLength(120) utm_source?: string;
  @IsOptional() @IsString() @MaxLength(120) utm_medium?: string;
  @IsOptional() @IsString() @MaxLength(160) utm_campaign?: string;
  @IsOptional() @IsString() @MaxLength(160) utm_content?: string;
  @IsOptional() @IsString() @MaxLength(160) utm_term?: string;
  @IsOptional() @IsString() @MaxLength(120) idempotencyKey?: string;
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PublicOrderItemDto)
  items!: PublicOrderItemDto[];
}
