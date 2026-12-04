import { HalfAndHalfPricingService } from '../half-and-half-pricing.service';

describe('HalfAndHalfPricingService', () => {
  const svc = new HalfAndHalfPricingService();

  // Acceptance scenario #9: arithmetic average; scenario shared ingredients not duplicated
  it('selling price = (A + B) / 2', () => {
    const r = svc.calculate({ flavorA: { productId: 'marg', sellingPrice: '30.00', productionCost: '10.00' }, flavorB: { productId: 'pep', sellingPrice: '40.00', productionCost: '14.00' } });
    expect(r.sellingPrice.toFixed(2)).toBe('35.00');
  });
  it('production cost = (A*0.5) + (B*0.5)', () => {
    const r = svc.calculate({ flavorA: { productId: 'a', sellingPrice: '30', productionCost: '10.00' }, flavorB: { productId: 'b', sellingPrice: '40', productionCost: '14.00' } });
    expect(r.productionCost.toFixed(2)).toBe('12.00'); // 5 + 7
  });
  it('shared ingredients are not duplicated', () => {
    const shared = { dough: { quantity: '100', unitCost: '0.01' } };
    const r = svc.calculate({
      flavorA: { productId: 'a', sellingPrice: '30', productionCost: '10', ingredients: { ...shared, sauce: { quantity: '50', unitCost: '0.02' } } },
      flavorB: { productId: 'b', sellingPrice: '40', productionCost: '14', ingredients: { ...shared, cheese: { quantity: '50', unitCost: '0.03' } } }
    });
    // shared dough 100*0.5 + 100*0.5 = 100 * 0.01 = 1.00 (once); sauce 50*0.5=25*0.02=0.50; cheese 50*0.5=25*0.03=0.75
    expect(r.sharedIngredientsCost.toFixed(2)).toBe('2.25');
  });
  it('optional crust + addons add to price and cost', () => {
    const r = svc.calculate({ flavorA: { productId: 'a', sellingPrice: '30', productionCost: '10' }, flavorB: { productId: 'b', sellingPrice: '40', productionCost: '14' }, crustPrice: '5.00', crustCost: '1.00', addonsPrice: '3.00', addonsCost: '1.00' });
    expect(r.sellingPrice.toFixed(2)).toBe('43.00'); // 35 + 5 + 3
    expect(r.productionCost.toFixed(2)).toBe('14.00'); // 12 + 1 + 1
  });
});
