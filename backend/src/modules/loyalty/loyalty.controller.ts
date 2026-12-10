import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { IsBoolean, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { CurrentTenant } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { SkipCsrf } from '../../common/decorators/csrf.decorator';
import { CustomerJwtGuard } from './customer-jwt.guard';
import { LoyaltyService } from './loyalty.service';
class RegisterCustomerDto { @IsString() @MinLength(2) @MaxLength(120) name!: string; @IsString() @MinLength(10) @MaxLength(25) phone!: string; @IsString() @MinLength(8) @MaxLength(100) password!: string; }
class ProgramDto { @IsOptional() @IsBoolean() enabled?: boolean; @IsOptional() @Type(() => Number) @IsNumber() @Min(1) pointsPerCurrencyUnit?: number; @IsOptional() @Type(() => Number) @IsNumber() @Min(1) defaultRewardPoints?: number; @IsOptional() @Type(() => Number) @IsNumber() @Min(0.01) defaultRewardValue?: number; @IsOptional() @Type(() => Number) @IsNumber() @Min(1) pointsExpirationDays?: number | null; }
class RewardDto { @IsOptional() @IsString() @MinLength(2) title?: string; @IsOptional() @IsString() description?: string; @IsOptional() @Type(() => Number) @IsNumber() @Min(1) pointsCost?: number; @IsOptional() @Type(() => Number) @IsNumber() @Min(0.01) discountValue?: number; @IsOptional() @IsBoolean() active?: boolean; }
class RedeemDto { @IsString() rewardId!: string; }
class AdjustmentDto { @Type(() => Number) @IsNumber() points!: number; @IsString() @MinLength(3) description!: string; }
class LoginCustomerDto { @IsString() @MinLength(10) @MaxLength(25) phone!: string; @IsString() @MinLength(8) @MaxLength(100) password!: string; }
@ApiTags('customer-account')
@Controller()
export class LoyaltyController {
  constructor(private readonly loyalty: LoyaltyService) {}
  @Public() @SkipCsrf() @Throttle({ default: { limit: 5, ttl: 60000 } }) @Post('public/menus/:slug/customer-auth/register')
  register(@Param('slug') slug: string, @Body() dto: RegisterCustomerDto) { return this.loyalty.register(slug, dto); }
  @Public() @SkipCsrf() @Throttle({ default: { limit: 10, ttl: 60000 } }) @Post('public/menus/:slug/customer-auth/login')
  login(@Param('slug') slug: string, @Body() dto: LoginCustomerDto) { return this.loyalty.login(slug, dto.phone, dto.password); }
  @Get('loyalty/admin/program') @RequirePermissions('customers.manage') adminProgram(@CurrentTenant() companyId: string) { return this.loyalty.adminProgram(companyId); }
  @Patch('loyalty/admin/program') @RequirePermissions('customers.manage') updateProgram(@CurrentTenant() companyId: string, @Body() dto: ProgramDto) { return this.loyalty.updateAdminProgram(companyId, dto); }
  @Get('loyalty/admin/rewards') @RequirePermissions('customers.manage') adminRewards(@CurrentTenant() companyId: string) { return this.loyalty.adminRewards(companyId); }
  @Post('loyalty/admin/rewards') @RequirePermissions('customers.manage') createReward(@CurrentTenant() companyId: string, @Body() dto: RewardDto) { if (!dto.title || dto.pointsCost === undefined || dto.discountValue === undefined) throw new BadRequestException('Título, pontos e valor são obrigatórios.'); return this.loyalty.createReward(companyId, dto as { title: string; pointsCost: number; discountValue: number; description?: string; active?: boolean }); }
  @Patch('loyalty/admin/rewards/:id') @RequirePermissions('customers.manage') updateReward(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: RewardDto) { return this.loyalty.updateReward(companyId, id, dto); }
  @Get('loyalty/admin/customers') @RequirePermissions('customers.manage') adminCustomers(@CurrentTenant() companyId: string) { return this.loyalty.adminCustomers(companyId); }
  @Post('loyalty/admin/customers/:id/adjustment') @RequirePermissions('customers.manage') adjustPoints(@CurrentTenant() companyId: string, @Param('id') id: string, @Body() dto: AdjustmentDto) { return this.loyalty.adjustPoints(companyId, id, dto.points, dto.description); }
  @Public() @SkipCsrf() @UseGuards(CustomerJwtGuard) @Post('customer-account/me/redeem')
  redeem(@Req() req: Request & { user: any }, @Body() dto: RedeemDto) { return this.loyalty.redeem(req.user.companyId, req.user.customerId, dto.rewardId); }
  @Public() @UseGuards(CustomerJwtGuard) @Get('customer-account/me')
  me(@Req() req: Request & { user: any }) { return this.loyalty.customerSummary(req.user.companyId, req.user.customerId); }
  @Public() @UseGuards(CustomerJwtGuard) @Get('customer-account/me/transactions')
  transactions(@Req() req: Request & { user: any }) { return this.loyalty.listTransactions(req.user.companyId, req.user.customerId); }
}
