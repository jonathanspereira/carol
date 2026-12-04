import { Decimal } from '../../../common/utils/money';
export interface RecipeDefinition {
    yieldQuantity: string | number | Decimal;
    items: Array<{
        ingredientId: string;
        quantity: string | number | Decimal;
        wasteFactorPercent?: string | number | Decimal;
    }>;
}
export interface OrderItemForDeduction {
    productId: string | null;
    quantity: string | number | Decimal;
    halfAndHalf?: boolean;
    secondFlavorProductId?: string | null;
}
export interface DeductionPlan {
    ingredients: Array<{
        ingredientId: string;
        quantity: Decimal;
    }>;
    products: Array<{
        productId: string;
        quantity: Decimal;
    }>;
}
export declare class InventoryDeductionService {
    computeRequiredQuantities(items: OrderItemForDeduction[], recipesByProduct: Map<string, RecipeDefinition>, opts?: {
        trackProductStock?: (id: string) => boolean;
    }): DeductionPlan;
}
