import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OrderPricingService } from './services/order-pricing.service';
import { ProductCostService, RecipeCostInput } from './services/product-cost.service';
import { HalfAndHalfPricingService, HalfAndHalfInput } from './services/half-and-half-pricing.service';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';

@ApiTags('pricing')
@Controller('pricing')
class PricingController {
  constructor(
    private readonly orderPricing: OrderPricingService,
    private readonly productCostSvc: ProductCostService,
    private readonly halfAndHalfSvc: HalfAndHalfPricingService
  ) {}

  @Post('order-calculate')
  @RequirePermissions('pricing.view')
  orderCalculate(@Body() body: { lines: { unitPrice: number; quantity: number; discount?: number; additions?: number }[]; deliveryFee?: number; orderDiscount?: number }) {
    return this.orderPricing.computeOrderTotals(body.lines, { deliveryFee: body.deliveryFee, orderDiscount: body.orderDiscount });
  }

  @Post('product-cost')
  @RequirePermissions('pricing.view')
  productCost(@Body() body: RecipeCostInput & { profitMarginPercent?: number }) {
    return this.productCostSvc.computeCostBreakdown(body);
  }

  @Post('half-and-half')
  @RequirePermissions('pricing.view')
  halfAndHalf(@Body() body: HalfAndHalfInput) {
    return this.halfAndHalfSvc.calculate(body);
  }
}

// append controller registration
export { PricingController };
