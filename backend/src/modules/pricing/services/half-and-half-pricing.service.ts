import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface HalfFlavor {
  productId: string;
  sellingPrice: string | number | Decimal; // flavor base price for the chosen size
  productionCost: string | number | Decimal;
  // ingredient usage map (base unit) for shared-ingredient merging
  ingredients?: Record<string, { quantity: string | number | Decimal; unitCost: string | number | Decimal }>;
}

export interface HalfAndHalfInput {
  flavorA: HalfFlavor;
  flavorB: HalfFlavor;
  crustPrice?: string | number | Decimal; // optional crust extra price
  crustCost?: string | number | Decimal;
  addonsPrice?: string | number | Decimal; // additional toppings price total
  addonsCost?: string | number | Decimal;
}

export interface HalfAndHalfResult {
  sellingPrice: Decimal; // (A + B)/2 + crust + addons
  productionCost: Decimal; // (costA*0.5) + (costB*0.5) + crustCost + addonsCost; shared not duplicated
  sharedIngredientsCost: Decimal; // merged shared-ingredient cost (diagnostic)
  profit: Decimal;
  profitMarginPercent: Decimal;
}

@Injectable()
export class HalfAndHalfPricingService {
  calculate(input: HalfAndHalfInput): HalfAndHalfResult {
    const a = toDecimal(input.flavorA.sellingPrice);
    const b = toDecimal(input.flavorB.sellingPrice);
    const half = new Decimal('0.5');
    const crustPrice = toDecimal(input.crustPrice ?? 0);
    const addonsPrice = toDecimal(input.addonsPrice ?? 0);

    // Selling price: arithmetic average of the two flavors + optional crust + addons
    const sellingPrice = money(a.plus(b).times(half).plus(crustPrice).plus(addonsPrice));

    // Production cost base formula
    let productionCost = toDecimal(input.flavorA.productionCost)
      .times(half)
      .plus(toDecimal(input.flavorB.productionCost).times(half));
    productionCost = productionCost.plus(toDecimal(input.crustCost ?? 0)).plus(toDecimal(input.addonsCost ?? 0));

    // Shared-ingredient diagnostic: merge maps; shared counted once (0.5 each side => 1x)
    const sharedIngredientsCost = this.mergeSharedIngredients(input.flavorA.ingredients, input.flavorB.ingredients);
    productionCost = money(productionCost);

    const profit = money(sellingPrice.minus(productionCost));
    const profitMarginPercent = sellingPrice.isZero() ? new Decimal(0) : money(profit.div(sellingPrice).times(100));
    return { sellingPrice, productionCost, sharedIngredientsCost, profit, profitMarginPercent };
  }

  /**
   * Merge ingredient usage from two halves. Each half uses 0.5x its recipe;
   * shared ingredients combine to a single 1x entry (not duplicated).
   */
  mergeSharedIngredients(
    a?: Record<string, { quantity: string | number | Decimal; unitCost: string | number | Decimal }>,
    b?: Record<string, { quantity: string | number | Decimal; unitCost: string | number | Decimal }>
  ): Decimal {
    const half = new Decimal('0.5');
    const merged = new Map<string, { qty: Decimal; unitCost: Decimal }>();
    const addSide = (side?: Record<string, { quantity: string | number | Decimal; unitCost: string | number | Decimal }>) => {
      if (!side) return;
      for (const [name, v] of Object.entries(side)) {
        const cur = merged.get(name) ?? { qty: new Decimal(0), unitCost: toDecimal(v.unitCost) };
        cur.qty = cur.qty.plus(toDecimal(v.quantity).times(half));
        cur.unitCost = toDecimal(v.unitCost);
        merged.set(name, cur);
      }
    };
    addSide(a);
    addSide(b);
    let cost = new Decimal(0);
    for (const v of merged.values()) cost = cost.plus(v.qty.times(v.unitCost));
    return money(cost);
  }
}
