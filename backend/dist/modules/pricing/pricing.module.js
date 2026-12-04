"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PricingModule = void 0;
const common_1 = require("@nestjs/common");
const order_pricing_service_1 = require("./services/order-pricing.service");
const product_cost_service_1 = require("./services/product-cost.service");
const half_and_half_pricing_service_1 = require("./services/half-and-half-pricing.service");
const combo_pricing_service_1 = require("../combos/services/combo-pricing.service");
const pricing_controller_1 = require("./pricing.controller");
let PricingModule = class PricingModule {
};
exports.PricingModule = PricingModule;
exports.PricingModule = PricingModule = __decorate([
    (0, common_1.Module)({ controllers: [pricing_controller_1.PricingController], providers: [order_pricing_service_1.OrderPricingService, product_cost_service_1.ProductCostService, half_and_half_pricing_service_1.HalfAndHalfPricingService, combo_pricing_service_1.ComboPricingService], exports: [order_pricing_service_1.OrderPricingService, product_cost_service_1.ProductCostService, half_and_half_pricing_service_1.HalfAndHalfPricingService, combo_pricing_service_1.ComboPricingService] })
], PricingModule);
//# sourceMappingURL=pricing.module.js.map