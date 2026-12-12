import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface RecipeCostInput {
  yieldQuantity: string | number | Decimal;
  items: Array<{ quantity: string | number | Decimal; unitCost: string | number | Decimal; wasteFactorPercent?: string | number | Decimal }>;
  laborCost?: string | number | Decimal;
  packagingCost?: string | number | Decimal;
  preparationTimeMinutes?: string | number | Decimal;
  desiredMonthlyProLabore?: string | number | Decimal;
  monthlyWorkingHours?: string | number | Decimal;
  fixedExpensePercent?: string | number | Decimal;
  taxPercent?: string | number | Decimal;
  profitMarginPercent?: string | number | Decimal;
}
export interface CostBreakdown {
  ingredientCost: Decimal;
  packagingCost: Decimal;
  cmv: Decimal;
  laborCost: Decimal;
  hourlyLaborRate: Decimal;
  fixedExpenseCost: Decimal;
  taxCost: Decimal;
  totalCost: Decimal;
  profitMarginPercent: Decimal;
  suggestedSalePrice: Decimal;
}
@Injectable()
export class ProductCostService {
  computeIngredientCost(input: RecipeCostInput): Decimal {
    const yieldQty = toDecimal(input.yieldQuantity);
    if (yieldQty.lte(0)) throw new Error('yieldQuantity must be > 0');
    let total = new Decimal(0);
    for (const item of input.items) {
      const effectiveQty = toDecimal(item.quantity).times(new Decimal(1).plus(toDecimal(item.wasteFactorPercent ?? 0).div(100)));
      total = total.plus(effectiveQty.times(toDecimal(item.unitCost)));
    }
    return total.div(yieldQty);
  }

  computeCostBreakdown(input: RecipeCostInput): CostBreakdown {
    const ingredientCost = this.computeIngredientCost(input);
    const packagingCost = toDecimal(input.packagingCost ?? 0);
    const cmv = ingredientCost.plus(packagingCost);
    const monthlyHours = toDecimal(input.monthlyWorkingHours ?? 220);
    const hourlyLaborRate = monthlyHours.gt(0) ? toDecimal(input.desiredMonthlyProLabore ?? 0).div(monthlyHours) : new Decimal(0);
    const laborCost = input.preparationTimeMinutes !== undefined
      ? hourlyLaborRate.times(toDecimal(input.preparationTimeMinutes)).div(60)
      : toDecimal(input.laborCost ?? 0);
    const totalCost = cmv.plus(laborCost);
    const fixedRate = toDecimal(input.fixedExpensePercent ?? 0).div(100);
    const taxRate = toDecimal(input.taxPercent ?? 0).div(100);
    const margin = toDecimal(input.profitMarginPercent ?? 0).div(100);
    const denominator = new Decimal(1).minus(fixedRate).minus(taxRate).minus(margin);
    const suggestedSalePrice = denominator.gt(0) ? money(totalCost.div(denominator)) : new Decimal(0);
    const fixedExpenseCost = money(suggestedSalePrice.times(fixedRate));
    const taxCost = money(suggestedSalePrice.times(taxRate));
    return {
      ingredientCost, packagingCost, cmv: money(cmv), laborCost: money(laborCost),
      hourlyLaborRate: money(hourlyLaborRate), fixedExpenseCost, taxCost,
      totalCost: money(totalCost), profitMarginPercent: toDecimal(input.profitMarginPercent ?? 0),
      suggestedSalePrice,
    };
  }

  convertToBaseUnit(quantity: string | number | Decimal, factor: string | number | Decimal): Decimal {
    return toDecimal(quantity).times(toDecimal(factor));
  }
}
