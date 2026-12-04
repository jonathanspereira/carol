"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PricingController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const order_pricing_service_1 = require("./services/order-pricing.service");
const product_cost_service_1 = require("./services/product-cost.service");
const half_and_half_pricing_service_1 = require("./services/half-and-half-pricing.service");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
let PricingController = class PricingController {
    constructor(orderPricing, productCostSvc, halfAndHalfSvc) {
        this.orderPricing = orderPricing;
        this.productCostSvc = productCostSvc;
        this.halfAndHalfSvc = halfAndHalfSvc;
    }
    orderCalculate(body) { return this.orderPricing.computeOrderTotals(body.lines, { deliveryFee: body.deliveryFee, orderDiscount: body.orderDiscount }); }
    productCost(body) { return this.productCostSvc.computeCostBreakdown(body); }
    halfAndHalf(body) { return this.halfAndHalfSvc.calculate(body); }
};
exports.PricingController = PricingController;
__decorate([
    (0, common_1.Post)('order-calculate'),
    (0, permissions_decorator_1.RequirePermissions)('pricing.view'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PricingController.prototype, "orderCalculate", null);
__decorate([
    (0, common_1.Post)('product-cost'),
    (0, permissions_decorator_1.RequirePermissions)('pricing.view'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PricingController.prototype, "productCost", null);
__decorate([
    (0, common_1.Post)('half-and-half'),
    (0, permissions_decorator_1.RequirePermissions)('pricing.view'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], PricingController.prototype, "halfAndHalf", null);
exports.PricingController = PricingController = __decorate([
    (0, swagger_1.ApiTags)('pricing'),
    (0, common_1.Controller)('pricing'),
    __metadata("design:paramtypes", [order_pricing_service_1.OrderPricingService, product_cost_service_1.ProductCostService, half_and_half_pricing_service_1.HalfAndHalfPricingService])
], PricingController);
//# sourceMappingURL=pricing.controller.js.map