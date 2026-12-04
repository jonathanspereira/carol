import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface ComboItemInput {
  unitPrice: string | number | Decimal;
  unitCost: string | number | Decimal;
  quantity: string | number | Decimal;
  optional?: boolean;
}

export interface ComboCalc {
  individualSaleTotal: Decimal; // sum of individual prices * qty
  comboPrice: Decimal; // final combo price
  totalCost: Decimal; // production cost
  discount: Decimal; // individual - combo
  profit: Decimal; // combo - cost
  profitMarginPercent: Decimal;
}

@Injectable()
export class ComboPricingService {
  /**
   * Combo price resolution:
   *  - explicit comboPrice wins
   *  - else individual total minus discountPercent
   * Optional items count toward individual total only if included (passed in `includeOptional`).
   */
  calculate(
    items: ComboItemInput[],
    opts: {
      comboPrice?: string | number | Decimal | null;
      discountPercent?: string | number | Decimal;
      includeOptional?: boolean;
    } = {}
  ): ComboCalc {
    const includeOptional = opts.includeOptional ?? false;
    let individualSaleTotal = new Decimal(0);
    let totalCost = new Decimal(0);
    for (const it of items) {
      if (it.optional && !includeOptional) continue;
      const qty = toDecimal(it.quantity);
      individualSaleTotal = individualSaleTotal.plus(toDecimal(it.unitPrice).times(qty));
      totalCost = totalCost.plus(toDecimal(it.unitCost).times(qty));
    }
    individualSaleTotal = money(individualSaleTotal);
    totalCost = money(totalCost);

    const discountPercent = toDecimal(opts.discountPercent ?? 0);
    let comboPrice: Decimal;
    if (opts.comboPrice !== undefined && opts.comboPrice !== null) {
      comboPrice = money(toDecimal(opts.comboPrice));
    } else {
      comboPrice = money(individualSaleTotal.times(new Decimal(1).minus(discountPercent.div(100))));
    }
    const discount = money(individualSaleTotal.minus(comboPrice));
    const profit = money(comboPrice.minus(totalCost));
    const profitMarginPercent = comboPrice.isZero() ? new Decimal(0) : money(profit.div(comboPrice).times(100));
    return { individualSaleTotal, comboPrice, totalCost, discount, profit, profitMarginPercent };
  }
}
