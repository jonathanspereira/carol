import { Injectable } from '@nestjs/common';
import { Decimal, money, toDecimal } from '../../../common/utils/money';

export interface PricingLineInput {
  unitPrice: string | number | Decimal;
  quantity: string | number | Decimal;
  discount?: string | number | Decimal; // line discount total
  additions?: string | number | Decimal; // line additions total (addons)
}

export interface LineTotal {
  lineTotal: Decimal;
  gross: Decimal;
  discount: Decimal;
  additions: Decimal;
}

export interface OrderTotals {
  subtotal: Decimal; // sum of line totals before order-level discount & delivery
  discountTotal: Decimal; // line discounts + order discount
  additionsTotal: Decimal;
  deliveryFee: Decimal;
  total: Decimal;
}

@Injectable()
export class OrderPricingService {
  /** Single line total = round(unitPrice*qty) - discount + additions. Never negative. */
  computeLineTotal(input: PricingLineInput): LineTotal {
    const unitPrice = toDecimal(input.unitPrice);
    const quantity = toDecimal(input.quantity);
    const discount = toDecimal(input.discount ?? 0);
    const additions = toDecimal(input.additions ?? 0);
    const gross = money(unitPrice.times(quantity));
    let lineTotal = money(gross.minus(discount).plus(additions));
    if (lineTotal.isNegative()) lineTotal = money(0);
    return { lineTotal, gross, discount, additions };
  }

  computeOrderTotals(
    lines: PricingLineInput[],
    opts: { deliveryFee?: string | number | Decimal; orderDiscount?: string | number | Decimal } = {}
  ): OrderTotals {
    let subtotal = new Decimal(0);
    let lineDiscounts = new Decimal(0);
    let additionsTotal = new Decimal(0);
    for (const line of lines) {
      const r = this.computeLineTotal(line);
      subtotal = subtotal.plus(r.gross);
      lineDiscounts = lineDiscounts.plus(r.discount);
      additionsTotal = additionsTotal.plus(r.additions);
    }
    const deliveryFee = money(toDecimal(opts.deliveryFee ?? 0));
    const orderDiscount = money(toDecimal(opts.orderDiscount ?? 0));
    const discountTotal = money(lineDiscounts.plus(orderDiscount));
    let total = money(subtotal.minus(discountTotal).plus(additionsTotal).plus(deliveryFee));
    if (total.isNegative()) total = money(0);
    return { subtotal: money(subtotal), discountTotal, additionsTotal: money(additionsTotal), deliveryFee, total };
  }

  /** Gross profit + margin from already-computed totals and cost snapshot. */
  computeProfit(total: string | number | Decimal, costTotal: string | number | Decimal): { profit: Decimal; marginPercent: Decimal } {
    const t = toDecimal(total);
    const c = toDecimal(costTotal);
    const profit = money(t.minus(c));
    const marginPercent = t.isZero() ? new Decimal(0) : money(profit.div(t).times(100));
    return { profit, marginPercent };
  }
}
