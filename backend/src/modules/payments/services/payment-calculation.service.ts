import { BadRequestException, Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export type PaymentStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED';

export interface PaymentSlice {
  amount: string | number | Decimal; // gross
  feeAmount?: string | number | Decimal;
  refunded?: string | number | Decimal;
}

@Injectable()
export class PaymentCalculationService {
  /** Sum of net received (gross - fee) across payments, minus refunds. */
  netReceived(payments: PaymentSlice[]): Decimal {
    let total = new Decimal(0);
    for (const p of payments) {
      const gross = toDecimal(p.amount);
      const fee = toDecimal(p.feeAmount ?? 0);
      total = total.plus(gross.minus(fee));
    }
    return money(total);
  }

  totalRefunded(payments: PaymentSlice[]): Decimal {
    return money(payments.reduce<Decimal>((acc, p) => acc.plus(toDecimal(p.refunded ?? 0)), new Decimal(0)));
  }

  /** Order is paid only when valid net receipts cover total due. */
  computeStatus(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded: string | number | Decimal = 0): PaymentStatus {
    const due = money(toDecimal(totalDue));
    const received = money(toDecimal(netReceived));
    const refunded = money(toDecimal(totalRefunded));
    if (refunded.gt(0)) {
      if (refunded.gte(received)) return 'REFUNDED';
      if (received.minus(refunded).lt(due)) return 'PARTIALLY_REFUNDED';
      return 'PARTIALLY_REFUNDED';
    }
    if (due.isZero()) return 'PAID';
    if (received.isZero()) return 'PENDING';
    if (received.gte(due)) return 'PAID';
    return 'PARTIALLY_PAID';
  }

  amountRemaining(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded: string | number | Decimal = 0): Decimal {
    const remaining = money(toDecimal(totalDue).minus(toDecimal(netReceived)).plus(toDecimal(totalRefunded)));
    return remaining.isNegative() ? money(0) : remaining;
  }

  /** Validate a new payment amount against remaining balance. */
  assertPaymentAllowed(totalDue: string | number | Decimal, netReceived: string | number | Decimal, amount: string | number | Decimal, allowOverpay = false): void {
    const amt = toDecimal(amount);
    if (amt.lte(0)) throw new BadRequestException('Payment amount must be greater than zero');
    if (!allowOverpay) {
      const remaining = this.amountRemaining(totalDue, netReceived);
      if (amt.gt(remaining.plus(new Decimal('0.01')))) throw new BadRequestException(`Payment exceeds remaining balance (${remaining.toFixed(2)})`);
    }
  }
}
