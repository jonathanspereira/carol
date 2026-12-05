import { Injectable } from '@nestjs/common'; import { Decimal, money, toDecimal } from '../../../common/utils/money';
export type DiscountType = 'VALUE' | 'PERCENT';
export interface PricingLineInput { unitPrice: string | number | Decimal; quantity: string | number | Decimal; discount?: string | number | Decimal; discountType?: DiscountType; additions?: string | number | Decimal; }
export interface LineTotal { lineTotal: Decimal; gross: Decimal; discount: Decimal; additions: Decimal; }
export interface OrderTotals { subtotal: Decimal; discountTotal: Decimal; additionsTotal: Decimal; deliveryFee: Decimal; total: Decimal; }
@Injectable() export class OrderPricingService {
  computeLineTotal(input: PricingLineInput): LineTotal {
    const gross = money(toDecimal(input.unitPrice).times(toDecimal(input.quantity)));
    const rawDiscount = toDecimal(input.discount ?? 0);
    // discount can be a flat VALUE (R$) or a PERCENT of gross
    let discount = rawDiscount;
    if (input.discountType === 'PERCENT') discount = money(gross.times(rawDiscount.div(100)));
    else discount = money(rawDiscount);
    if (discount.gt(gross)) discount = gross; // line total never negative
    const additions = toDecimal(input.additions ?? 0);
    let lineTotal = money(gross.minus(discount).plus(additions));
    if (lineTotal.isNegative()) lineTotal = money(0);
    return { lineTotal, gross, discount, additions };
  }
  computeOrderTotals(lines: PricingLineInput[], opts: { deliveryFee?: string | number | Decimal; orderDiscount?: string | number | Decimal; orderDiscountType?: DiscountType } = {}): OrderTotals { let subtotal = new Decimal(0); let ld = new Decimal(0); let at = new Decimal(0); for (const l of lines) { const r = this.computeLineTotal(l); subtotal = subtotal.plus(r.gross); ld = ld.plus(r.discount); at = at.plus(r.additions); } const deliveryFee = money(toDecimal(opts.deliveryFee ?? 0)); const orderDiscountRaw = toDecimal(opts.orderDiscount ?? 0); const orderDiscount = opts.orderDiscountType === 'PERCENT' ? money(subtotal.times(orderDiscountRaw.div(100))) : money(orderDiscountRaw); const discountTotal = money(ld.plus(orderDiscount)); let total = money(subtotal.minus(discountTotal).plus(at).plus(deliveryFee)); if (total.isNegative()) total = money(0); return { subtotal: money(subtotal), discountTotal, additionsTotal: money(at), deliveryFee, total }; }
  computeProfit(total: string | number | Decimal, costTotal: string | number | Decimal): { profit: Decimal; marginPercent: Decimal } { const t = toDecimal(total); const p = money(t.minus(toDecimal(costTotal))); return { profit: p, marginPercent: t.isZero() ? new Decimal(0) : money(p.div(t).times(100)) }; }
}
