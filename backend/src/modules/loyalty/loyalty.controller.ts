import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { SkipCsrf } from '../../common/decorators/csrf.decorator';
import { CustomerJwtGuard } from './customer-jwt.guard';
import { LoyaltyService } from './loyalty.service';
class RegisterCustomerDto { @IsString() @MinLength(2) @MaxLength(120) name!: string; @IsString() @MinLength(10) @MaxLength(25) phone!: string; @IsString() @MinLength(8) @MaxLength(100) password!: string; }
class LoginCustomerDto { @IsString() @MinLength(10) @MaxLength(25) phone!: string; @IsString() @MinLength(8) @MaxLength(100) password!: string; }
@ApiTags('customer-account')
@Controller()
export class LoyaltyController {
  constructor(private readonly loyalty: LoyaltyService) {}
  @Public() @SkipCsrf() @Throttle({ default: { limit: 5, ttl: 60000 } }) @Post('public/menus/:slug/customer-auth/register')
  register(@Param('slug') slug: string, @Body() dto: RegisterCustomerDto) { return this.loyalty.register(slug, dto); }
  @Public() @SkipCsrf() @Throttle({ default: { limit: 10, ttl: 60000 } }) @Post('public/menus/:slug/customer-auth/login')
  login(@Param('slug') slug: string, @Body() dto: LoginCustomerDto) { return this.loyalty.login(slug, dto.phone, dto.password); }
  @UseGuards(CustomerJwtGuard) @Get('customer-account/me')
  me(@Req() req: Request & { user: any }) { return this.loyalty.customerSummary(req.user.companyId, req.user.customerId); }
  @UseGuards(CustomerJwtGuard) @Get('customer-account/me/transactions')
  transactions(@Req() req: Request & { user: any }) { return this.loyalty.listTransactions(req.user.companyId, req.user.customerId); }
}
