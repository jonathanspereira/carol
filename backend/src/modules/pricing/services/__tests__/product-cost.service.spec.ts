import { ProductCostService } from '../product-cost.service';

describe('ProductCostService', () => {
  const svc = new ProductCostService();

  it('ingredient cost per unit with waste + yield', () => {
    // 100g flour @0.01/g + waste 10%, yield 10 units => (100*1.1*0.01)/10 = 0.11
    const cost = svc.computeIngredientCost({ yieldQuantity: 10, items: [{ quantity: 100, unitCost: 0.01, wasteFactorPercent: 10 }] });
    expect(cost.toFixed(4)).toBe('0.1100');
  });
  it('breakdown: ingredient + packaging + labor + indirect + fixed', () => {
    const b = svc.computeCostBreakdown({
      yieldQuantity: 1, items: [{ quantity: 10, unitCost: 1 }], // ingredient 10
      packagingCost: 1, laborCost: 2, indirectCostPercent: 10, fixedCostAllocation: 1, profitMarginPercent: 50
    });
    expect(b.ingredientCost.toFixed(2)).toBe('10.00');
    expect(b.totalCost.toFixed(2)).toBe('15.30'); // 10 +1 +2 +1.3(10% of 13) +1
    // price = cost/(1-0.5) = 30.60
    expect(b.suggestedSalePrice.toFixed(2)).toBe('30.60');
  });
  it('unit conversion', () => {
    expect(svc.convertToBaseUnit(1, 1000).toFixed(0)).toBe('1000'); // 1 kg -> 1000 g
  });
});
