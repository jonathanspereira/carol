import { BadRequestException, Injectable } from '@nestjs/common'; import { Decimal, toDecimal, money } from '../../../common/utils/money';
export type PaymentStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED';
export interface PaymentSlice { amount: string | number | Decimal; feeAmount?: string | number | Decimal; refunded?: string | number | Decimal; }
@Injectable() export class PaymentCalculationService {
  /** Gross amount paid by the customer; card fees are store expenses, not an unpaid order balance. */
  grossPaid(payments: PaymentSlice[]): Decimal { let t = new Decimal(0); for (const p of payments) t = t.plus(toDecimal(p.amount)); return money(t); }
  /** Net amount received by the store after payment-provider fees. */
  netReceived(payments: PaymentSlice[]): Decimal { let t = new Decimal(0); for (const p of payments) t = t.plus(toDecimal(p.amount).minus(toDecimal(p.feeAmount ?? 0))); return money(t); }
  totalRefunded(payments: PaymentSlice[]): Decimal { return money(payments.reduce<Decimal>((a, p) => a.plus(toDecimal(p.refunded ?? 0)), new Decimal(0))); }
  computeStatus(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded: string | number | Decimal = 0): PaymentStatus { const due = money(toDecimal(totalDue)); const rec = money(toDecimal(netReceived)); const ref = money(toDecimal(totalRefunded)); if (ref.gt(0)) { if (ref.gte(rec)) return 'REFUNDED'; return 'PARTIALLY_REFUNDED'; } if (due.isZero()) return 'PAID'; if (rec.isZero()) return 'PENDING'; if (rec.gte(due)) return 'PAID'; return 'PARTIALLY_PAID'; }
  amountRemaining(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded: string | number | Decimal = 0): Decimal { const r = money(toDecimal(totalDue).minus(toDecimal(netReceived)).plus(toDecimal(totalRefunded))); return r.isNegative() ? money(0) : r; }
  assertPaymentAllowed(totalDue: string | number | Decimal, netReceived: string | number | Decimal, amount: string | number | Decimal, allowOverpay = false): void { const a = toDecimal(amount); if (a.lte(0)) throw new BadRequestException('Payment amount must be greater than zero'); if (!allowOverpay) { const rem = this.amountRemaining(totalDue, netReceived); if (a.gt(rem.plus(new Decimal('0.01')))) throw new BadRequestException(`Payment exceeds remaining balance (${rem.toFixed(2)})`); } }
}
