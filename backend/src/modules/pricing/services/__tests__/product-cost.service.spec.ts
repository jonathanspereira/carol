import { ProductCostService } from '../product-cost.service';

describe('ProductCostService', () => {
  const svc = new ProductCostService();

  it('calculates ingredient cost per unit with waste and yield', () => {
    const cost = svc.computeIngredientCost({
      yieldQuantity: 10,
      items: [{ quantity: 100, unitCost: 0.01, wasteFactorPercent: 10 }],
    });
    expect(cost.toFixed(4)).toBe('0.1100');
  });

  it('includes packaging in CMV and calculates labor from monthly pro-labore and preparation time', () => {
    const b = svc.computeCostBreakdown({
      yieldQuantity: 1,
      items: [{ quantity: 10, unitCost: 1 }],
      packagingCost: 1,
      preparationTimeMinutes: 30,
      desiredMonthlyProLabore: 1500,
      monthlyWorkingHours: 220,
      fixedExpensePercent: 10,
      taxPercent: 5,
      profitMarginPercent: 20,
    });
    expect(b.ingredientCost.toFixed(2)).toBe('10.00');
    expect(b.cmv.toFixed(2)).toBe('11.00');
    expect(b.hourlyLaborRate.toFixed(2)).toBe('6.82');
    expect(b.laborCost.toFixed(2)).toBe('3.41');
    expect(b.totalCost.toFixed(2)).toBe('14.41');
    expect(b.suggestedSalePrice.toFixed(2)).toBe('22.17');
    expect(b.fixedExpenseCost.toFixed(2)).toBe('2.22');
    expect(b.taxCost.toFixed(2)).toBe('1.11');
  });

  it('unit conversion', () => {
    expect(svc.convertToBaseUnit(1, 1000).toFixed(0)).toBe('1000');
  });
});
