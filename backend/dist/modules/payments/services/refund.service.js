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
Object.defineProperty(exports, "__esModule", { value: true });
exports.RefundService = void 0;
const common_1 = require("@nestjs/common");
const money_1 = require("../../../common/utils/money");
const payment_calculation_service_1 = require("./payment-calculation.service");
let RefundService = class RefundService {
    constructor(payments) {
        this.payments = payments;
    }
    validateAndCompute(ctx, methodIsCash) { const amount = (0, money_1.money)((0, money_1.toDecimal)(ctx.refundAmount)); if (amount.lte(0))
        throw new common_1.BadRequestException('Refund amount must be greater than zero'); const refundable = (0, money_1.money)((0, money_1.toDecimal)(ctx.netReceived).minus((0, money_1.toDecimal)(ctx.alreadyRefunded))); if (amount.gt(refundable.plus(new money_1.Decimal('0.01'))))
        throw new common_1.BadRequestException(`Refund exceeds refundable amount (${refundable.toFixed(2)})`); const newAmountRefunded = (0, money_1.money)((0, money_1.toDecimal)(ctx.alreadyRefunded).plus(amount)); const status = this.payments.computeStatus((0, money_1.toDecimal)(ctx.orderTotal), (0, money_1.toDecimal)(ctx.netReceived), newAmountRefunded); return { refundAmount: amount, newAmountRefunded, newPaymentStatus: status, requiresCashOut: methodIsCash }; }
};
exports.RefundService = RefundService;
exports.RefundService = RefundService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [payment_calculation_service_1.PaymentCalculationService])
], RefundService);
//# sourceMappingURL=refund.service.js.map