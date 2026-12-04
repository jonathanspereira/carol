import { OrderPricingService } from './services/order-pricing.service';
import { ProductCostService, RecipeCostInput } from './services/product-cost.service';
import { HalfAndHalfPricingService, HalfAndHalfInput } from './services/half-and-half-pricing.service';
export declare class PricingController {
    private readonly orderPricing;
    private readonly productCostSvc;
    private readonly halfAndHalfSvc;
    constructor(orderPricing: OrderPricingService, productCostSvc: ProductCostService, halfAndHalfSvc: HalfAndHalfPricingService);
    orderCalculate(body: {
        lines: {
            unitPrice: number;
            quantity: number;
            discount?: number;
            additions?: number;
        }[];
        deliveryFee?: number;
        orderDiscount?: number;
    }): import("./services/order-pricing.service").OrderTotals;
    productCost(body: RecipeCostInput & {
        profitMarginPercent?: number;
    }): import("./services/product-cost.service").CostBreakdown;
    halfAndHalf(body: HalfAndHalfInput): import("./services/half-and-half-pricing.service").HalfAndHalfResult;
}
