import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'; import { PaymentMethod, PaymentStatus } from '@prisma/client'; import { PrismaService } from '../../../database/prisma.service'; import { AuditService } from '../../audit/audit.service'; import { CardFeeCalculationService, CardFeeRule } from './card-fee-calculation.service'; import { PaymentCalculationService } from './payment-calculation.service'; import { RefundService } from './refund.service'; import { Decimal, money, toDecimal } from '../../../common/utils/money'; import { LoyaltyService } from '../../loyalty/loyalty.service';
export interface CreatePaymentInput { orderId: string; method: PaymentMethod; cardType?: 'DEBIT' | 'CREDIT' | 'NOT_APPLICABLE'; installments?: number; amount: string | number; changeFor?: string | number | null; reference?: string; idempotencyKey?: string; cashSessionId?: string; confirmed?: boolean; occurredAt?: string; }
@Injectable() export class PaymentService { constructor(private readonly prisma: PrismaService, private readonly cardFees: CardFeeCalculationService, private readonly calc: PaymentCalculationService, private readonly refunds: RefundService, private readonly audit: AuditService, private readonly loyalty: LoyaltyService) {}
  async createPayment(companyId: string, operatorId: string, input: CreatePaymentInput): Promise<unknown> { if (input.idempotencyKey) { const e = await this.prisma.payment.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } }); if (e) return e; } const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } }); if (!order) throw new NotFoundException('Pedido não encontrado'); if (order.status === 'CANCELLED') throw new BadRequestException('Pedido cancelado'); const amount = money(toDecimal(input.amount)); if (amount.lte(0)) throw new BadRequestException('Valor deve ser maior que zero'); if (!amount.isFinite()) throw new BadRequestException('Valor inválido'); const isCard = input.method === 'CREDIT_CARD' || input.method === 'DEBIT_CARD'; const installments = isCard ? Math.max(1, input.installments ?? 1) : 1; const cardType = isCard ? (input.cardType ?? (input.method === 'CREDIT_CARD' ? 'CREDIT' : 'DEBIT')) : 'NOT_APPLICABLE';
    let feeAmount = money(0); if (isCard) { const rules = await this.prisma.cardFeeConfiguration.findMany({ where: { companyId, active: true }, select: { method: true, cardType: true, installments: true, percentageFee: true, fixedFee: true, active: true } }); const rule = this.cardFees.matchRule(rules.map((r) => ({ method: r.method, cardType: r.cardType, installments: r.installments, percentageFee: r.percentageFee, fixedFee: r.fixedFee, active: r.active })), input.method, cardType, installments); feeAmount = this.cardFees.calculate(amount, rule as CardFeeRule | null).feeAmount; } const netAmount = money(amount.minus(feeAmount));
    // closed-register protection: cannot record cash into a closed session
    if (input.method === 'CASH') { const sid = input.cashSessionId ?? order.cashSessionId ?? null; if (sid) { const ses = await this.prisma.cashSession.findFirst({ where: { id: sid, companyId } }); if (ses && ses.status === 'CLOSED') throw new BadRequestException('Caixa fechado'); } }
    // CASH `changeFor` (troco): amount customer will pay / give in exchange; must be >= amount applied
    let changeForDecimal: Decimal | null = null;
    if (input.method === 'CASH' && input.changeFor !== undefined && input.changeFor !== null && String(input.changeFor) !== '') {
      changeForDecimal = money(toDecimal(input.changeFor)); if (changeForDecimal.isNegative() || !changeForDecimal.isFinite()) throw new BadRequestException('Valor para troco inválido'); if (changeForDecimal.lt(amount)) throw new BadRequestException('O valor para troco deve ser maior ou igual ao valor pago');
    } else if (input.method !== 'CASH' && input.changeFor != null) { throw new BadRequestException('Troco só pode ser informado para pagamento em dinheiro.'); }

    const confirmed = input.method === 'PIX' ? (input.confirmed ?? false) : true; const status: PaymentStatus = confirmed ? 'PAID' : 'PENDING'; const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date(); if (!Number.isFinite(occurredAt.getTime())) throw new BadRequestException('Data do pagamento inválida'); const cashSessionId = input.method === 'CASH' ? (input.cashSessionId ?? order.cashSessionId ?? null) : null;
    const payment = await this.prisma.$transaction(async (tx) => { const currentOrder = await tx.order.findFirst({ where: { id: order.id, companyId } }); if (!currentOrder) throw new NotFoundException('Pedido não encontrado'); if (currentOrder.status === 'CANCELLED') throw new BadRequestException('Pedido cancelado'); const onlineIntent = await tx.payment.findFirst({ where: { companyId, orderId: order.id, status: 'PENDING', reference: 'ONLINE_CHECKOUT' }, orderBy: { createdAt: 'asc' } }); const registered = await tx.payment.aggregate({ where: { companyId, orderId: order.id, status: { in: ['PENDING', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, ...(onlineIntent ? { id: { not: onlineIntent.id } } : {}) }, _sum: { amount: true } }); const grossRegistered = toDecimal(registered._sum.amount ?? 0); const remaining = money(toDecimal(currentOrder.total).plus(currentOrder.amountRefunded).minus(grossRegistered)); if (remaining.lte(0)) throw new BadRequestException('Este pedido já está totalmente pago. Não é permitido registrar outro pagamento.'); if (amount.gt(remaining)) throw new BadRequestException(`O pagamento excede o saldo restante de R$ ${remaining.toFixed(2)}.`); const paymentData = { method: input.method, cardType, installments, amount, feeAmount, netAmount, changeFor: changeForDecimal, status, reference: input.reference ?? 'ORDER_PAYMENT', idempotencyKey: input.idempotencyKey ?? null, cashSessionId, operatorId, confirmedBy: confirmed ? operatorId : null, confirmedAt: confirmed ? occurredAt : null, ...(input.occurredAt ? { createdAt: occurredAt } : {}) }; const p = onlineIntent ? await tx.payment.update({ where: { id: onlineIntent.id }, data: paymentData }) : await tx.payment.create({ data: { companyId, orderId: order.id, ...paymentData } });
      if (confirmed) { if (input.method === 'CASH' && cashSessionId) await tx.cashMovement.create({ data: { companyId, cashSessionId, type: 'CASH_SALE', amount, description: `Pedido ${order.orderNumber}`, operatorId, referenceType: 'PAYMENT', referenceId: p.id } }); await tx.financialTransaction.create({ data: { companyId, type: 'REVENUE', category: 'SALES', amount, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id, idempotencyKey: input.idempotencyKey ? `rev:${input.idempotencyKey}` : null, description: `Pedido ${order.orderNumber}`, occurredAt } }); if (feeAmount.gt(0)) { await tx.financialTransaction.create({ data: { companyId, type: 'CARD_FEE', category: 'CARD_FEE', amount: feeAmount, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id, idempotencyKey: input.idempotencyKey ? `fee:${input.idempotencyKey}` : null, description: `Taxa cartão pedido ${order.orderNumber}`, occurredAt } }); await tx.expense.create({ data: { companyId, category: 'CARD_FEE', description: `Taxa cartão pedido ${order.orderNumber}`, amount: feeAmount, paymentMethod: input.method, account: this.accountFor(input.method), referenceType: 'PAYMENT', referenceId: p.id, occurredAt } }); } const paidTotals = await tx.payment.aggregate({ where: { companyId, orderId: order.id, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } }, _sum: { amount: true } }); if (toDecimal(paidTotals._sum.amount ?? 0).gte(currentOrder.total)) await this.loyalty.awardForPaidOrder(tx, companyId, order.id); } return p; }, { isolationLevel: 'Serializable' });
    await this.recalcOrderPayment(companyId, order.id); await this.audit.record({ companyId, userId: operatorId, action: 'payment.create', entityType: 'Payment', entityId: payment.id, after: { amount, feeAmount, netAmount, method: input.method } }); return payment; }

  async confirmPix(companyId: string, operatorId: string, paymentId: string): Promise<unknown> { const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, companyId, method: 'PIX' } }); if (!payment) throw new NotFoundException('Pagamento PIX não encontrado'); if (payment.status === 'PAID') return payment; const order = await this.prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } }); await this.prisma.$transaction(async (tx) => { await tx.payment.update({ where: { id: paymentId }, data: { status: 'PAID', confirmedBy: operatorId, confirmedAt: new Date() } }); await tx.financialTransaction.create({ data: { companyId, type: 'REVENUE', category: 'SALES', amount: payment.amount, account: 'PIX', referenceType: 'PAYMENT', referenceId: paymentId, idempotencyKey: `rev:pix:${paymentId}`, description: `Pedido ${order.orderNumber}` } }); const paidTotals = await tx.payment.aggregate({ where: { companyId, orderId: order.id, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } }, _sum: { amount: true } }); if (toDecimal(paidTotals._sum.amount ?? 0).gte(order.total)) await this.loyalty.awardForPaidOrder(tx, companyId, order.id); }); await this.recalcOrderPayment(companyId, order.id); return this.prisma.payment.findUniqueOrThrow({ where: { id: paymentId } }); }

  async refund(companyId: string, operatorId: string, input: { orderId: string; paymentId?: string; amount: string | number; method: PaymentMethod; reason?: string; idempotencyKey?: string }): Promise<unknown> {
    if (input.idempotencyKey) {
      const existing = await this.prisma.refund.findFirst({ where: { companyId, idempotencyKey: input.idempotencyKey } });
      if (existing) return existing;
    }
    const order = await this.prisma.order.findFirst({ where: { id: input.orderId, companyId } });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    const amount = money(toDecimal(input.amount));
    if (!amount.isFinite() || amount.lte(0)) throw new BadRequestException('Valor do estorno deve ser maior que zero');

    const refund = await this.prisma.$transaction(async (tx) => {
      const currentOrder = await tx.order.findFirst({ where: { id: order.id, companyId } });
      if (!currentOrder) throw new NotFoundException('Pedido não encontrado');
      const payments = await tx.payment.findMany({
        where: { companyId, orderId: order.id, status: { in: ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'] } },
      });
      let selectedPayment: (typeof payments)[number] | undefined;
      let previouslyRefundedOnPayment = new Decimal(0);
      if (input.paymentId) {
        selectedPayment = payments.find((payment) => payment.id === input.paymentId);
        if (!selectedPayment) throw new BadRequestException('O pagamento informado não pertence a este pedido ou não está confirmado.');
        const previousRefunds = await tx.refund.aggregate({
          where: { companyId, paymentId: selectedPayment.id },
          _sum: { amount: true },
        });
        previouslyRefundedOnPayment = toDecimal(previousRefunds._sum.amount ?? 0);
        const refundableFromPayment = money(toDecimal(selectedPayment.netAmount).minus(previouslyRefundedOnPayment));
        if (amount.gt(refundableFromPayment)) {
          throw new BadRequestException(`O estorno excede o valor líquido disponível deste pagamento (R$ ${refundableFromPayment.toFixed(2)}).`);
        }
      }
      const netReceived = money(payments.reduce((sum, payment) => sum.plus(payment.netAmount), new Decimal(0)));
      const result = this.refunds.validateAndCompute({
        orderTotal: currentOrder.total,
        netReceived,
        alreadyRefunded: toDecimal(currentOrder.amountRefunded),
        refundAmount: amount,
      }, input.method === 'CASH');

      const created = await tx.refund.create({
        data: {
          companyId, orderId: order.id, paymentId: input.paymentId ?? null,
          amount: result.refundAmount, method: input.method, reason: input.reason,
          idempotencyKey: input.idempotencyKey ?? null, operatorId,
          cashSessionId: input.method === 'CASH' ? order.cashSessionId : null,
        },
      });
      if (result.requiresCashOut && order.cashSessionId) {
        const cashSession = await tx.cashSession.findFirst({ where: { id: order.cashSessionId, companyId } });
        if (cashSession?.status === 'OPEN') {
          await tx.cashMovement.create({
            data: {
              companyId, cashSessionId: order.cashSessionId, type: 'CASH_REFUND',
              amount: result.refundAmount, description: `Estorno pedido ${order.orderNumber}`,
              operatorId, referenceType: 'REFUND', referenceId: created.id,
            },
          });
        }
      }
      await tx.order.update({
        where: { id: order.id },
        data: { amountRefunded: result.newAmountRefunded },
      });
      await this.loyalty.reverseForRefund(tx, companyId, order.id, created.id, result.newAmountRefunded);
      if (selectedPayment) {
        const refundedOnPayment = previouslyRefundedOnPayment.plus(result.refundAmount);
        const paymentStatus: PaymentStatus = refundedOnPayment.gte(selectedPayment.netAmount) ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
        await tx.payment.update({ where: { id: selectedPayment.id }, data: { status: paymentStatus } });
      }
      await tx.financialTransaction.create({
        data: {
          companyId, type: 'REFUND', category: 'REFUND', amount: result.refundAmount,
          account: this.accountFor(input.method), referenceType: 'REFUND', referenceId: created.id,
          idempotencyKey: input.idempotencyKey ? `refund:${input.idempotencyKey}` : null,
          description: `Estorno pedido ${order.orderNumber}`,
        },
      });
      return created;
    }, { isolationLevel: 'Serializable' });

    await this.recalcOrderPayment(companyId, order.id);
    await this.audit.record({
      companyId, userId: operatorId, action: 'payment.refund', entityType: 'Refund',
      entityId: refund.id, after: { amount, paymentId: input.paymentId ?? null },
    });
    return refund;
  }


  async updatePayment(companyId: string, paymentId: string, input: { amount?: string | number; method?: PaymentMethod; reference?: string }): Promise<unknown> {
    const payment = await this.prisma.payment.findFirst({ where: { id: paymentId, companyId } });
    if (!payment) throw new NotFoundException('Pagamento não encontrado');
    if (payment.status !== 'PENDING') {
      throw new BadRequestException('Pagamentos confirmados não podem ser editados. Registre um estorno e um novo pagamento para manter o financeiro e o fechamento de caixa consistentes.');
    }
    const amount = input.amount !== undefined ? money(toDecimal(input.amount)) : payment.amount;
    if (!amount.isFinite() || amount.lte(0)) throw new BadRequestException('Valor deve ser maior que zero');
    const method = input.method ?? payment.method;
    let feeAmount = money(0);
    if (method === 'CREDIT_CARD' || method === 'DEBIT_CARD') {
      const rules = await this.prisma.cardFeeConfiguration.findMany({
        where: { companyId, active: true },
        select: { method: true, cardType: true, installments: true, percentageFee: true, fixedFee: true, active: true },
      });
      const cardType = method === 'CREDIT_CARD' ? 'CREDIT' : 'DEBIT';
      const installments = Math.max(1, payment.installments);
      const rule = this.cardFees.matchRule(
        rules.map((r) => ({ method: r.method, cardType: r.cardType, installments: r.installments, percentageFee: r.percentageFee, fixedFee: r.fixedFee, active: r.active })),
        method, cardType, installments,
      );
      feeAmount = this.cardFees.calculate(amount, rule as CardFeeRule | null).feeAmount;
    }
    const netAmount = money(amount.minus(feeAmount));
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        amount, method, cardType: method === 'CREDIT_CARD' ? 'CREDIT' : method === 'DEBIT_CARD' ? 'DEBIT' : 'NOT_APPLICABLE',
        feeAmount, netAmount, reference: input.reference ?? payment.reference,
      },
    });
  }
  async listByOrder(companyId: string, orderId: string): Promise<unknown> { await this.prisma.order.findFirstOrThrow({ where: { id: orderId, companyId } }); return this.prisma.payment.findMany({ where: { orderId, companyId }, orderBy: { createdAt: 'asc' } }); }

  async recalcOrderPayment(companyId: string, orderId: string): Promise<void> { const order = await this.prisma.order.findFirst({ where: { id: orderId, companyId } }); if (!order) return; const payments = await this.prisma.payment.findMany({ where: { companyId, orderId } }); const confirmed = payments.filter((p) => p.status === 'PAID' || p.status === 'PARTIALLY_REFUNDED' || p.status === 'REFUNDED'); let net = new Decimal(0); for (const p of confirmed) net = net.plus(p.amount).minus(p.feeAmount); const amountPaid = money(net); const status = this.calc.computeStatus(order.total, amountPaid, toDecimal(order.amountRefunded)); await this.prisma.order.update({ where: { id: orderId }, data: { amountPaid, paymentStatus: status } }); }

  private accountFor(method: PaymentMethod): 'CASH' | 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'BANK' { switch (method) { case 'CASH': return 'CASH'; case 'PIX': return 'PIX'; case 'CREDIT_CARD': return 'CREDIT_CARD'; case 'DEBIT_CARD': return 'DEBIT_CARD'; default: return 'BANK'; } } }
