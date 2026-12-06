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
exports.PaymentService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../database/prisma.service");
const audit_service_1 = require("../../audit/audit.service");
const card_fee_calculation_service_1 = require("./card-fee-calculation.service");
const payment_calculation_service_1 = require("./payment-calculation.service");
const refund_service_1 = require("./refund.service");
const money_1 = require("../../../common/utils/money");
let PaymentService = class PaymentService {
    constructor(prisma, cardFees, calc, refunds, audit) {
        this.prisma = prisma;
        this.cardFees = cardFees;
        this.calc = calc;
        this.refunds = refunds;
        this.audit = audit;
    }
    async createPayment(companyId, operatorId, input) {
        if (input.idempotencyKey) {
            const e = await this.prisma.payment.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } });
            if (e)
                return e;
        }
        const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } });
        if (!order)
            throw new common_1.NotFoundException('Pedido não encontrado');
        if (order.status === 'CANCELLED')
            throw new common_1.BadRequestException('Pedido cancelado');
        const amount = (0, money_1.money)((0, money_1.toDecimal)(input.amount));
        if (amount.lte(0))
            throw new common_1.BadRequestException('Valor deve ser maior que zero');
        const isCard = input.method === 'CREDIT_CARD' || input.method === 'DEBIT_CARD';
        const installments = isCard ? Math.max(1, input.installments ?? 1) : 1;
        const cardType = isCard ? (input.cardType ?? (input.method === 'CREDIT_CARD' ? 'CREDIT' : 'DEBIT')) : 'NOT_APPLICABLE';
        let feeAmount = (0, money_1.money)(0);
        if (isCard) {
            const rules = await this.prisma.cardFeeConfiguration.findMany({ where: { companyId, active: true }, select: { method: true, cardType: true, installments: true, percentageFee: true, fixedFee: true, active: true } });
            const rule = this.cardFees.matchRule(rules.map((r) => ({ method: r.method, cardType: r.cardType, installments: r.installments, percentageFee: r.percentageFee, fixedFee: r.fixedFee, active: r.active })), input.method, cardType, installments);
            feeAmount = this.cardFees.calculate(amount, rule).feeAmount;
        }
        const netAmount = (0, money_1.money)(amount.minus(feeAmount));
        const confirmed = input.method === 'PIX' ? (input.confirmed ?? false) : true;
        const status = confirmed ? 'PAID' : 'PENDING';
        const cashSessionId = input.method === 'CASH' ? (input.cashSessionId ?? order.cashSessionId ?? null) : null;
        const payment = await this.prisma.$transaction(async (tx) => {
            const p = await tx.payment.create({ data: { companyId, orderId: order.id, method: input.method, cardType, installments, amount, feeAmount, netAmount, status, reference: input.reference, idempotencyKey: input.idempotencyKey ?? null, cashSessionId, operatorId, confirmedBy: confirmed ? operatorId : null, confirmedAt: confirmed ? new Date() : null } });
            if (confirmed) {
                if (input.method === 'CASH' && cashSessionId)
                    await tx.cashMovement.create({ data: { companyId, cashSessionId, type: 'CASH_SALE', amount, description: `Pedido ${order.orderNumber}`, operatorId, referenceType: 'PAYMENT', referenceId: p.id } });
                await tx.financialTransaction.create({ data: { companyId, type: 'REVENUE', category: 'SALES', amount, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id, idempotencyKey: input.idempotencyKey ? `rev:${input.idempotencyKey}` : null, description: `Pedido ${order.orderNumber}` } });
                if (feeAmount.gt(0)) {
                    await tx.financialTransaction.create({ data: { companyId, type: 'CARD_FEE', category: 'CARD_FEE', amount: feeAmount, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id, idempotencyKey: input.idempotencyKey ? `fee:${input.idempotencyKey}` : null, description: `Taxa cartão pedido ${order.orderNumber}` } });
                    await tx.expense.create({ data: { companyId, category: 'CARD_FEE', description: `Taxa cartão pedido ${order.orderNumber}`, amount: feeAmount, paymentMethod: input.method, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id } });
                }
            }
            return p;
        });
        await this.recalcOrderPayment(companyId, order.id);
        await this.audit.record({ companyId, userId: operatorId, action: 'payment.create', entityType: 'Payment', entityId: payment.id, after: { amount, feeAmount, netAmount, method: input.method } });
        return payment;
    }
    async confirmPix(companyId, operatorId, paymentId) { const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, companyId, method: 'PIX' } }); if (!payment)
        throw new common_1.NotFoundException('Pagamento PIX não encontrado'); if (payment.status === 'PAID')
        return payment; const order = await this.prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } }); await this.prisma.$transaction(async (tx) => { await tx.payment.update({ where: { id: paymentId }, data: { status: 'PAID', confirmedBy: operatorId, confirmedAt: new Date() } }); await tx.financialTransaction.create({ data: { companyId, type: 'REVENUE', category: 'SALES', amount: payment.amount, account: 'PIX', referenceType: 'PAYMENT', referenceId: paymentId, idempotencyKey: `rev:pix:${paymentId}`, description: `Pedido ${order.orderNumber}` } }); }); await this.recalcOrderPayment(companyId, order.id); return this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } }); }
    async refund(companyId, operatorId, input) {
        if (input.idempotencyKey) {
            const e = await this.prisma.refund.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } });
            if (e)
                return e;
        }
        const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } });
        if (!order)
            throw new common_1.NotFoundException('Pedido não encontrado');
        const payments = await this.prisma.payment.findMany({ where: { companyId, orderId: order.id, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } } });
        const netReceived = (0, money_1.money)(payments.reduce((a, p) => a + Number(p.amount) - Number(p.feeAmount), 0));
        const result = this.refunds.validateAndCompute({ orderTotal: order.total, netReceived, alreadyRefunded: (0, money_1.toDecimal)(order.amountRefunded), refundAmount: input.amount }, input.method === 'CASH');
        const refund = await this.prisma.$transaction(async (tx) => { const r = await tx.refund.create({ data: { companyId, orderId: order.id, paymentId: input.paymentId ?? null, amount: result.refundAmount, method: input.method, reason: input.reason, idempotencyKey: input.idempotencyKey ?? null, operatorId } }); if (result.requiresCashOut && order.cashSessionId)
            await tx.cashMovement.create({ data: { companyId, cashSessionId: order.cashSessionId, type: 'CASH_REFUND', amount: result.refundAmount, description: `Estorno pedido ${order.orderNumber}`, operatorId, referenceType: 'REFUND', referenceId: r.id } }); await tx.order.update({ where: { id: order.id }, data: { amountRefunded: order.amountRefunded.plus(result.refundAmount) } }); await tx.financialTransaction.create({ data: { companyId, type: 'REFUND', category: 'REFUND', amount: result.refundAmount, account: this.accountFor(input.method), referenceType: 'REFUND', referenceId: r.id, idempotencyKey: input.idempotencyKey ? `refund:${input.idempotencyKey}` : null, description: `Estorno pedido ${order.orderNumber}` } }); return r; });
        await this.recalcOrderPayment(companyId, order.id);
        await this.audit.record({ companyId, userId: operatorId, action: 'payment.refund', entityType: 'Refund', entityId: refund.id, after: { amount: result.refundAmount } });
        return refund;
    }
    async updatePayment(companyId, paymentId, input) {
        const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, companyId } });
        if (!payment)
            throw new common_1.NotFoundException('Pagamento não encontrado');
        const amount = input.amount !== undefined ? (0, money_1.money)((0, money_1.toDecimal)(input.amount)) : payment.amount;
        if (amount.lte(0))
            throw new common_1.BadRequestException('Valor deve ser maior que zero');
        const method = input.method ?? payment.method;
        let feeAmount = (0, money_1.money)(0);
        if (method === 'CREDIT_CARD' || method === 'DEBIT_CARD') {
            const rules = await this.prisma.cardFeeConfiguration.findMany({ where: { companyId, active: true }, select: { method: true, cardType: true, installments: true, percentageFee: true, fixedFee: true, active: true } });
            const rule = this.cardFees.matchRule(rules.map((r) => ({ method: r.method, cardType: r.cardType, installments: r.installments, percentageFee: r.percentageFee, fixedFee: r.fixedFee, active: r.active })), method, payment.cardType, payment.installments);
            feeAmount = this.cardFees.calculate(amount, rule).feeAmount;
        }
        const netAmount = (0, money_1.money)(amount.minus(feeAmount));
        await this.prisma.payment.update({ where: { id: paymentId }, data: { amount, method, feeAmount, netAmount, reference: input.reference ?? payment.reference } });
        await this.recalcOrderPayment(companyId, payment.orderId);
        return this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
    }
    async listByOrder(companyId, orderId) { await this.prisma.order.findFirstOrThrow({ where: { id: orderId, companyId } }); return this.prisma.payment.findMany({ where: { orderId, companyId }, orderBy: { createdAt: 'asc' } }); }
    async recalcOrderPayment(companyId, orderId) { const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } }); if (!order)
        return; const payments = await this.prisma.payment.findMany({ where: { companyId, orderId } }); const confirmed = payments.filter((p) => p.status === 'PAID' || p.status === 'PARTIALLY_REFUNDED' || p.status === 'REFUNDED'); let net = new money_1.Decimal(0); for (const p of confirmed)
        net = net.plus(p.amount).minus(p.feeAmount); const amountPaid = (0, money_1.money)(net); const status = this.calc.computeStatus(order.total, amountPaid, (0, money_1.toDecimal)(order.amountRefunded)); await this.prisma.order.update({ where: { id: orderId }, data: { amountPaid, paymentStatus: status } }); }
    accountFor(method) { switch (method) {
        case 'CASH': return 'CASH';
        case 'PIX': return 'PIX';
        case 'CREDIT_CARD': return 'CREDIT_CARD';
        case 'DEBIT_CARD': return 'DEBIT_CARD';
        default: return 'BANK';
    } }
};
exports.PaymentService = PaymentService;
exports.PaymentService = PaymentService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, card_fee_calculation_service_1.CardFeeCalculationService, payment_calculation_service_1.PaymentCalculationService, refund_service_1.RefundService, audit_service_1.AuditService])
], PaymentService);
//# sourceMappingURL=payment.service.js.map