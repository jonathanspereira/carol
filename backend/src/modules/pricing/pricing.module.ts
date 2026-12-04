import { Module } from '@nestjs/common';
import { OrderPricingService } from './services/order-pricing.service';
import { ProductCostService } from './services/product-cost.service';
import { HalfAndHalfPricingService } from './services/half-and-half-pricing.service';
import { ComboPricingService } from '../combos/services/combo-pricing.service';
import { PricingController } from './pricing.controller';

@Module({
  controllers: [PricingController],
  providers: [OrderPricingService, ProductCostService, HalfAndHalfPricingService, ComboPricingService],
  exports: [OrderPricingService, ProductCostService, HalfAndHalfPricingService, ComboPricingService]
})
export class PricingModule {}
