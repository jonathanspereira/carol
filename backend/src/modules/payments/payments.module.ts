import { Body, Controller, Get, Module, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '@prisma/client';
import { CurrentTenant, CurrentUser } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../database/prisma.service';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { CardFeeCalculationService } from './services/card-fee-calculation.service';
import { PaymentCalculationService } from './services/payment-calculation.service';
import { PaymentService } from './services/payment.service';
import { RefundService } from './services/refund.service';

class CreatePaymentDto {
  @IsString() orderId!: string;
  @IsEnum(PaymentMethod) method!: PaymentMethod;
  @IsOptional() @IsEnum(['DEBIT', 'CREDIT', 'NOT_APPLICABLE']) cardType?: 'DEBIT' | 'CREDIT' | 'NOT_APPLICABLE';
  @IsOptional() @IsNumber() @Type(() => Number) installments?: number;
  @IsNumber() @Type(() => Number) amount!: number;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() cashSessionId?: string;
  @IsOptional() confirmed?: boolean;
}
class RefundDto { @IsString() orderId!: string; @IsOptional() @IsString() paymentId?: string; @IsNumber() @Type(() => Number) amount!: number; @IsEnum(PaymentMethod) method!: PaymentMethod; @IsOptional() @IsString() reason?: string; @IsOptional() @IsString() idempotencyKey?: string; }

@ApiTags('payments')
@Controller('payments')
class PaymentsController {
  constructor(private readonly payments: PaymentService, private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('payments.view')
  listAll(@CurrentTenant() companyId: string) { return this.prisma.payment.findMany({ where: { companyId }, orderBy: { createdAt: 'desc' }, take: 200 }); }

  @Get('order/:orderId')
  @RequirePermissions('payments.view')
  list(@CurrentTenant() companyId: string, @Param('orderId') orderId: string) { return this.payments.listByOrder(companyId, orderId); }

  @Post()
  @RequirePermissions('payments.create')
  create(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() dto: CreatePaymentDto) { return this.payments.createPayment(companyId, user.userId, dto); }

  @Post(':id/confirm-pix')
  @RequirePermissions('payments.create')
  confirmPix(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Param('id') id: string) { return this.payments.confirmPix(companyId, user.userId, id); }

  @Post('refund')
  @RequirePermissions('payments.refund')
  refund(@CurrentTenant() companyId: string, @CurrentUser() user: AuthUser, @Body() dto: RefundDto) { return this.payments.refund(companyId, user.userId, dto); }
}

@Module({
  controllers: [PaymentsController],
  providers: [CardFeeCalculationService, PaymentCalculationService, PaymentService, RefundService],
  exports: [PaymentService, CardFeeCalculationService, PaymentCalculationService]
})
export class PaymentsModule {}
