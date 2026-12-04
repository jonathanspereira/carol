import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CardFeeCalculationService, CardFeeRule } from './card-fee-calculation.service';
import { PaymentCalculationService } from './payment-calculation.service';
import { RefundService } from './refund.service';
import { Decimal, money, toDecimal } from '../../../common/utils/money';

export interface CreatePaymentInput {
  orderId: string;
  method: PaymentMethod;
  cardType?: 'DEBIT' | 'CREDIT' | 'NOT_APPLICABLE';
  installments?: number;
  amount: string | number; // gross paid by customer
  reference?: string;
  idempotencyKey?: string;
  cashSessionId?: string;
  confirmed?: boolean; // PIX manual confirmation
}

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cardFees: CardFeeCalculationService,
    private readonly calc: PaymentCalculationService,
    private readonly refunds: RefundService,
    private readonly audit: AuditService
  ) {}

  async createPayment(companyId: string, operatorId: string, input: CreatePaymentInput): Promise<unknown> {
    if (input.idempotencyKey) {
      const existing = await this.prisma.payment.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } });
      if (existing) return existing; // duplicate request => no duplicate entry
    }
    const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    if (order.status === 'CANCELLED') throw new BadRequestException('Pedido cancelado');
    const amount = money(toDecimal(input.amount));
    if (amount.lte(0)) throw new BadRequestException('Valor deve ser maior que zero');

    const isCard = input.method === 'CREDIT_CARD' || input.method === 'DEBIT_CARD';
    const installments = isCard ? Math.max(1, input.installments ?? 1) : 1;
    const cardType = isCard ? (input.cardType ?? (input.method === 'CREDIT_CARD' ? 'CREDIT' : 'DEBIT')) : 'NOT_APPLICABLE';

    // card fee (expense, does NOT change customer price)
    let feeAmount = money(0);
    if (isCard) {
      const rules = await this.prisma.cardFeeConfiguration.findMany({ where: { companyId, active: true }, select: { method: true, cardType: true, installments: true, percentageFee: true, fixedFee: true, active: true } });
      const rule = this.cardFees.matchRule(rules.map((r) => ({ method: r.method, cardType: r.cardType, installments: r.installments, percentageFee: r.percentageFee, fixedFee: r.fixedFee, active: r.active })), input.method, cardType, installments);
      feeAmount = this.cardFees.calculate(amount, rule as CardFeeRule | null).feeAmount;
    }
    const netAmount = money(amount.minus(feeAmount));

    // PIX manual confirmation: not paid until operator confirms
    const confirmed = input.method === 'PIX' ? (input.confirmed ?? false) : true;
    const status: PaymentStatus = confirmed ? 'PAID' : 'PENDING';
    const cashSessionId = input.method === 'CASH' ? (input.cashSessionId ?? order.cashSessionId ?? null) : null;

    const payment = await this.prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          companyId, orderId: order.id, method: input.method, cardType, installments, amount, feeAmount, netAmount, status,
          reference: input.reference, idempotencyKey: input.idempotencyKey ?? null, cashSessionId, operatorId,
          confirmedBy: confirmed ? operatorId : null, confirmedAt: confirmed ? new Date() : null
        }
      });
      // Only confirmed payments count toward amountPaid. (PENDING PIX doesn't mark paid.)
      if (confirmed) {
        // physical cash only for CASH
        if (input.method === 'CASH' && cashSessionId) {
          await tx.cashMovement.create({ data: { companyId, cashSessionId, type: 'CASH_SALE', amount, description: `Pedido ${order.orderNumber}`, operatorId, referenceType: 'PAYMENT', referenceId: p.id } });
        }
        // financial entries (no double counting); transfers excluded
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

  async confirmPix(companyId: string, operatorId: string, paymentId: string): Promise<unknown> {
    const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, companyId, method: 'PIX' } });
    if (!payment) throw new NotFoundException('Pagamento PIX não encontrado');
    if (payment.status === 'PAID') return payment; // idempotent
    const order = await this.prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } });
    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: paymentId }, data: { status: 'PAID', confirmedBy: operatorId, confirmedAt: new Date() } });
      await tx.financialTransaction.create({ data: { companyId, type: 'REVENUE', category: 'SALES', amount: payment.amount, account: 'PIX', referenceType: 'PAYMENT', referenceId: paymentId, idempotencyKey: `rev:pix:${paymentId}`, description: `Pedido ${order.orderNumber}` } });
    });
    await this.recalcOrderPayment(companyId, order.id);
    return this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  }

  async refund(companyId: string, operatorId: string, input: { orderId: string; paymentId?: string; amount: string | number; method: PaymentMethod; reason?: string; idempotencyKey?: string }): Promise<unknown> {
    if (input.idempotencyKey) {
      const existing = await this.prisma.refund.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } });
      if (existing) return existing;
    }
    const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } });
    if (!order) throw new NotFoundException('Pedido não encontrado');

    const { netReceived } = await this.orderReceived(companyId, order.id);
    const alreadyRefunded = toDecimal(order.amountRefunded);
    const result = this.refunds.validateAndCompute({ orderTotal: order.total, netReceived, alreadyRefunded, refundAmount: input.amount }, input.method === 'CASH');

    const refund = await this.prisma.$transaction(async (tx) => {
      const r = await tx.refund.create({ data: { companyId, orderId: order.id, paymentId: input.paymentId ?? null, amount: result.refundAmount, method: input.method, reason: input.reason, idempotencyKey: input.idempotencyKey ?? null, operatorId } });
      // physical cash out only for cash refunds
      if (result.requiresCashOut && order.cashSessionId) {
        await tx.cashMovement.create({ data: { companyId, cashSessionId: order.cashSessionId, type: 'CASH_REFUND', amount: result.refundAmount, description: `Estorno pedido ${order.orderNumber}`, operatorId, referenceType: 'REFUND', referenceId: r.id } });
      }
      await tx.order.update({ where: { id: order.id }, data: { amountRefunded: order.amountRefunded.plus(result.refundAmount) } });
      await tx.financialTransaction.create({ data: { companyId, type: 'REFUND', category: 'REFUND', amount: result.refundAmount, account: this.accountFor(input.method), referenceType: 'REFUND', referenceId: r.id, idempotencyKey: input.idempotencyKey ? `refund:${input.idempotencyKey}` : null, description: `Estorno pedido ${order.orderNumber}` } });
      return r;
    });

    await this.recalcOrderPayment(companyId, order.id);
    await this.audit.record({ companyId, userId: operatorId, action: 'payment.refund', entityType: 'Refund', entityId: refund.id, after: { amount: result.refundAmount } });
    return refund;
  }

  async listByOrder(companyId: string, orderId: string): Promise<unknown> {
    await this.prisma.order.findFirstOrThrow({ where: { id: orderId, companyId } });
    return this.prisma.payment.findMany({ where: { orderId, companyId }, orderBy: { createdAt: 'asc' } });
  }

  // ------------------------------------------------------------ internals
  private async orderReceived(companyId: string, orderId: string): Promise<{ netReceived: number }> {
    const payments = await this.prisma.payment.findMany({ where: { companyId, orderId, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } } });
    const net = payments.reduce((acc, p) => acc + Number(p.amount) - Number(p.feeAmount), 0);
    return { netReceived: Math.round(net * 100) / 100 };
  }

  async recalcOrderPayment(companyId: string, orderId: string): Promise<void> {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } });
    if (!order) return;
    const payments = await this.prisma.payment.findMany({ where: { companyId, orderId } });
    const confirmed = payments.filter((p) => p.status === 'PAID' || p.status === 'PARTIALLY_REFUNDED' || p.status === 'REFUNDED');
    let netReceived = new Decimal(0);
    for (const p of confirmed) netReceived = netReceived.plus(p.amount).minus(p.feeAmount);
    const amountPaid = money(netReceived);
    const amountRefunded = toDecimal(order.amountRefunded);
    const status = this.calc.computeStatus(order.total, amountPaid, amountRefunded);
    await this.prisma.order.update({ where: { id: orderId }, data: { amountPaid, paymentStatus: status } });
  }

  private accountFor(method: PaymentMethod): 'CASH' | 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK' {
    switch (method) {
      case 'CASH': return 'CASH';
      case 'PIX': return 'PIX';
      case 'CREDIT_CARD': return 'CREDIT_CARD';
      case 'DEBIT_CARD': return 'DEBIT_CARD';
      default: return 'BANK';
    }
  }
}
