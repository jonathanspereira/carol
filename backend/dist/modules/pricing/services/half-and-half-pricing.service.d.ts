import { Decimal } from '../../../common/utils/money';
export interface HalfFlavor {
    productId: string;
    sellingPrice: string | number | Decimal;
    productionCost: string | number | Decimal;
    ingredients?: Record<string, {
        quantity: string | number | Decimal;
        unitCost: string | number | Decimal;
    }>;
}
export interface HalfAndHalfInput {
    flavorA: HalfFlavor;
    flavorB: HalfFlavor;
    crustPrice?: string | number | Decimal;
    crustCost?: string | number | Decimal;
    addonsPrice?: string | number | Decimal;
    addonsCost?: string | number | Decimal;
}
export interface HalfAndHalfResult {
    sellingPrice: Decimal;
    productionCost: Decimal;
    sharedIngredientsCost: Decimal;
    profit: Decimal;
    profitMarginPercent: Decimal;
}
export declare class HalfAndHalfPricingService {
    calculate(input: HalfAndHalfInput): HalfAndHalfResult;
    mergeSharedIngredients(a?: Record<string, {
        quantity: string | number | Decimal;
        unitCost: string | number | Decimal;
    }>, b?: Record<string, {
        quantity: string | number | Decimal;
        unitCost: string | number | Decimal;
    }>): Decimal;
}
