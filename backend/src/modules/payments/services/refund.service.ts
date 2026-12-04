import { BadRequestException, Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';
import { PaymentCalculationService, PaymentStatus } from './payment-calculation.service';

export interface RefundContext {
  orderTotal: string | number | Decimal;
  netReceived: string | number | Decimal; // total net received across payments
  alreadyRefunded: string | number | Decimal; // total previously refunded
  refundAmount: string | number | Decimal; // requested refund
}

export interface RefundResult {
  refundAmount: Decimal;
  newAmountRefunded: Decimal;
  newPaymentStatus: PaymentStatus;
  // cash refunds require returning physical cash; electronic refunds do not touch cash drawer
  requiresCashOut: boolean;
}

@Injectable()
export class RefundService {
  constructor(private readonly payments: PaymentCalculationService) {}

  validateAndCompute(ctx: RefundContext, methodIsCash: boolean): RefundResult {
    const amount = money(toDecimal(ctx.refundAmount));
    if (amount.lte(0)) throw new BadRequestException('Refund amount must be greater than zero');
    const refundable = money(toDecimal(ctx.netReceived).minus(toDecimal(ctx.alreadyRefunded)));
    if (amount.gt(refundable.plus(new Decimal('0.01')))) {
      throw new BadRequestException(`Refund exceeds refundable amount (${refundable.toFixed(2)})`);
    }
    const newAmountRefunded = money(toDecimal(ctx.alreadyRefunded).plus(amount));
    const totalDue = money(toDecimal(ctx.orderTotal));
    const status = this.payments.computeStatus(totalDue, toDecimal(ctx.netReceived), newAmountRefunded);
    return { refundAmount: amount, newAmountRefunded, newPaymentStatus: status, requiresCashOut: methodIsCash };
  }
}
