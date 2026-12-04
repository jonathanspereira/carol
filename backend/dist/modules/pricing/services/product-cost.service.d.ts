import { Decimal } from '../../../common/utils/money';
export interface RecipeCostInput {
    yieldQuantity: string | number | Decimal;
    items: Array<{
        quantity: string | number | Decimal;
        unitCost: string | number | Decimal;
        wasteFactorPercent?: string | number | Decimal;
    }>;
    laborCost?: string | number | Decimal;
    packagingCost?: string | number | Decimal;
    indirectCost?: string | number | Decimal;
    indirectCostPercent?: string | number | Decimal;
    fixedCostAllocation?: string | number | Decimal;
}
export interface CostBreakdown {
    ingredientCost: Decimal;
    packagingCost: Decimal;
    laborCost: Decimal;
    indirectCost: Decimal;
    fixedCost: Decimal;
    totalCost: Decimal;
    profitMarginPercent: Decimal;
    suggestedSalePrice: Decimal;
}
export declare class ProductCostService {
    computeIngredientCost(input: RecipeCostInput): Decimal;
    computeCostBreakdown(input: RecipeCostInput & {
        profitMarginPercent?: string | number | Decimal;
    }): CostBreakdown;
    convertToBaseUnit(q: string | number | Decimal, factor: string | number | Decimal): Decimal;
}
