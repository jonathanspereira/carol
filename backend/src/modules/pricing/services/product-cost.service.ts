import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface CostComponent {
  name: string;
  quantity: Decimal;
  unit: string;
  unitCost: Decimal; // per base unit
  cost: Decimal;
}

export interface RecipeCostInput {
  yieldQuantity: string | number | Decimal;
  items: Array<{
    quantity: string | number | Decimal; // in base unit
    unitCost: string | number | Decimal; // per base unit
    wasteFactorPercent?: string | number | Decimal;
  }>;
  laborCost?: string | number | Decimal; // per yield
  packagingCost?: string | number | Decimal; // per yield
  indirectCost?: string | number | Decimal; // per yield
  indirectCostPercent?: string | number | Decimal; // % applied to (ingredient+labor+packaging)
  fixedCostAllocation?: string | number | Decimal; // per yield
}

export interface CostBreakdown {
  ingredientCost: Decimal;
  packagingCost: Decimal;
  laborCost: Decimal;
  indirectCost: Decimal;
  fixedCost: Decimal;
  totalCost: Decimal; // per yield unit
  profitMarginPercent: Decimal;
  suggestedSalePrice: Decimal;
}

@Injectable()
export class ProductCostService {
  /** Ingredient cost per produced unit from recipe items (waste + yield aware). */
  computeIngredientCost(input: RecipeCostInput): Decimal {
    const yieldQty = toDecimal(input.yieldQuantity);
    if (yieldQty.isZero()) throw new Error('yieldQuantity must be > 0');
    let total = new Decimal(0);
    for (const item of input.items) {
      const waste = toDecimal(item.wasteFactorPercent ?? 0);
      const effectiveQty = toDecimal(item.quantity).times(new Decimal(1).plus(waste.div(100)));
      total = total.plus(effectiveQty.times(toDecimal(item.unitCost)));
    }
    return total.div(yieldQty); // per produced unit
  }

  computeCostBreakdown(input: RecipeCostInput & { profitMarginPercent?: string | number | Decimal }): CostBreakdown {
    const ingredientCost = this.computeIngredientCost(input);
    const packagingCost = toDecimal(input.packagingCost ?? 0);
    const laborCost = toDecimal(input.laborCost ?? 0);
    const fixedCost = toDecimal(input.fixedCostAllocation ?? 0);
    const explicitIndirect = toDecimal(input.indirectCost ?? 0);
    const indirectPct = toDecimal(input.indirectCostPercent ?? 0);
    const baseForPct = ingredientCost.plus(laborCost).plus(packagingCost);
    const indirectCost = explicitIndirect.plus(baseForPct.times(indirectPct.div(100)));
    const totalCost = ingredientCost.plus(packagingCost).plus(laborCost).plus(indirectCost).plus(fixedCost);
    const margin = toDecimal(input.profitMarginPercent ?? 0);
    // price = cost / (1 - margin/100); guard margin >= 100
    let suggestedSalePrice = new Decimal(0);
    if (margin.isZero()) suggestedSalePrice = money(totalCost);
    else if (margin.gte(100)) suggestedSalePrice = money(totalCost.times(1 + margin.div(100).toNumber()));
    else suggestedSalePrice = money(totalCost.div(new Decimal(1).minus(margin.div(100))));
    return {
      ingredientCost,
      packagingCost,
      laborCost,
      indirectCost,
      fixedCost,
      totalCost,
      profitMarginPercent: margin,
      suggestedSalePrice
    };
  }

  /** Unit conversion to base unit. conversionFactor = purchase->base factor. */
  convertToBaseUnit(quantity: string | number | Decimal, conversionFactor: string | number | Decimal): Decimal {
    return toDecimal(quantity).times(toDecimal(conversionFactor));
  }
}
