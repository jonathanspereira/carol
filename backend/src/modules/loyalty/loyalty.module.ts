import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyService } from './loyalty.service';
import { CustomerJwtGuard } from './customer-jwt.guard';
@Module({ imports: [JwtModule.register({})], controllers: [LoyaltyController], providers: [LoyaltyService, CustomerJwtGuard], exports: [LoyaltyService] })
export class LoyaltyModule {}
