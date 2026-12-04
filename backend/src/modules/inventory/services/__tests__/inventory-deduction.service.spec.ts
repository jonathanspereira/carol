import { InventoryDeductionService } from '../inventory-deduction.service';

describe('InventoryDeductionService', () => {
  const svc = new InventoryDeductionService();

  it('scales recipe by quantity and yield + waste', () => {
    const recipes = new Map([['pizza', { yieldQuantity: 1, items: [{ ingredientId: 'dough', quantity: 200, wasteFactorPercent: 5 }] }]]);
    const plan = svc.computeRequiredQuantities([{ productId: 'pizza', quantity: 2 }], recipes, { trackProductStock: () => false });
    // 200*1.05*2 = 420
    expect(plan.ingredients.find((i) => i.ingredientId === 'dough')?.quantity.toFixed(0)).toBe('420');
  });
  it('half-and-half uses 0.5x each + shared not duplicated', () => {
    const recipes = new Map([
      ['a', { yieldQuantity: 1, items: [{ ingredientId: 'dough', quantity: 100 }, { ingredientId: 'sauce', quantity: 50 }] }],
      ['b', { yieldQuantity: 1, items: [{ ingredientId: 'dough', quantity: 100 }, { ingredientId: 'cheese', quantity: 50 }] }]
    ]);
    const plan = svc.computeRequiredQuantities([{ productId: 'a', quantity: 1, halfAndHalf: true, secondFlavorProductId: 'b' }], recipes, { trackProductStock: () => false });
    const dough = plan.ingredients.find((i) => i.ingredientId === 'dough')?.quantity.toNumber();
    expect(dough).toBe(100); // 0.5*100 + 0.5*100
    expect(plan.ingredients.find((i) => i.ingredientId === 'sauce')?.quantity.toNumber()).toBe(25);
    expect(plan.ingredients.find((i) => i.ingredientId === 'cheese')?.quantity.toNumber()).toBe(25);
  });
  it('merges repeated ingredients across items', () => {
    const recipes = new Map([['x', { yieldQuantity: 1, items: [{ ingredientId: 'oil', quantity: 10 }] }]]);
    const plan = svc.computeRequiredQuantities([{ productId: 'x', quantity: 1 }, { productId: 'x', quantity: 2 }], recipes, { trackProductStock: () => false });
    expect(plan.ingredients.find((i) => i.ingredientId === 'oil')?.quantity.toNumber()).toBe(30);
  });
});
