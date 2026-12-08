import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { PricingModule } from '../pricing/pricing.module';
import { CombosModule } from '../combos/combos.module';
import { PublicMenuController } from './public-menu.controller';
import { StoreHoursService } from './services/store-hours.service';
import { PublicCatalogService } from './services/public-catalog.service';
import { PublicOrderService } from './services/public-order.service';

@Module({
  imports: [OrdersModule, PricingModule, CombosModule],
  controllers: [PublicMenuController],
  providers: [StoreHoursService, PublicCatalogService, PublicOrderService],
  exports: [StoreHoursService, PublicCatalogService, PublicOrderService],
})
export class PublicMenuModule {}
