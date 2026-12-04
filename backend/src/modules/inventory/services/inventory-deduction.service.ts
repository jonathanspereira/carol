import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal } from '../../../common/utils/money';

export interface RecipeDefinition {
  yieldQuantity: string | number | Decimal;
  items: Array<{
    ingredientId: string;
    quantity: string | number | Decimal; // base unit per yield
    wasteFactorPercent?: string | number | Decimal;
  }>;
}

export interface OrderItemForDeduction {
  productId: string | null;
  quantity: string | number | Decimal;
  halfAndHalf?: boolean;
  secondFlavorProductId?: string | null;
  // products from combos are pre-expanded by caller into extra product entries
}

export interface DeductionPlan {
  ingredients: Array<{ ingredientId: string; quantity: Decimal }>; // base units
  products: Array<{ productId: string; quantity: Decimal }>;
}

@Injectable()
export class InventoryDeductionService {
  /**
   * Compute total ingredient + product quantities to deduct.
   * Half-and-half uses 0.5x each flavor recipe; shared ingredients merge (not duplicated).
   * Pure: caller applies transactionally and guards idempotency (order.inventoryDeducted).
   */
  computeRequiredQuantities(
    items: OrderItemForDeduction[],
    recipesByProduct: Map<string, RecipeDefinition>,
    opts: { trackProductStock?: (productId: string) => boolean } = {}
  ): DeductionPlan {
    const ingredientTotals = new Map<string, Decimal>();
    const productTotals = new Map<string, Decimal>();

    const addRecipe = (productId: string, qtyMultiplier: Decimal) => {
      const recipe = recipesByProduct.get(productId);
      if (!recipe) return;
      const yieldQty = toDecimal(recipe.yieldQuantity);
      if (yieldQty.isZero()) return;
      for (const item of recipe.items) {
        const waste = toDecimal(item.wasteFactorPercent ?? 0);
        const perUnit = toDecimal(item.quantity).times(new Decimal(1).plus(waste.div(100))).div(yieldQty);
        const add = perUnit.times(qtyMultiplier);
        ingredientTotals.set(item.ingredientId, (ingredientTotals.get(item.ingredientId) ?? new Decimal(0)).plus(add));
      }
    };

    for (const item of items) {
      const qty = toDecimal(item.quantity);
      if (qty.isZero()) continue;
      if (item.halfAndHalf && item.secondFlavorProductId) {
        // two halves => 0.5x each recipe
        if (item.productId) addRecipe(item.productId, qty.times(new Decimal('0.5')));
        addRecipe(item.secondFlavorProductId, qty.times(new Decimal('0.5')));
      } else if (item.productId) {
        addRecipe(item.productId, qty);
      }
      // product-level stock (non-ingredient products)
      if (item.productId && (opts.trackProductStock?.(item.productId) ?? true)) {
        // half-and-half products don't deduct a whole unit of a separate SKU for the second flavor
        productTotals.set(item.productId, (productTotals.get(item.productId) ?? new Decimal(0)).plus(qty));
      }
    }

    return {
      ingredients: [...ingredientTotals.entries()].map(([ingredientId, quantity]) => ({ ingredientId, quantity })),
      products: [...productTotals.entries()].map(([productId, quantity]) => ({ productId, quantity }))
    };
  }
}
