import { ComboPricingService } from '../combo-pricing.service';

describe('ComboPricingService', () => {
  const svc = new ComboPricingService();
  const items = [
    { unitPrice: '20.00', unitCost: '8.00', quantity: 1 },
    { unitPrice: '10.00', unitCost: '4.00', quantity: 1 }
  ];
  it('individual total vs combo price + profit', () => {
    const r = svc.calculate(items, { comboPrice: '25.00' });
    expect(r.individualSaleTotal.toFixed(2)).toBe('30.00');
    expect(r.comboPrice.toFixed(2)).toBe('25.00');
    expect(r.totalCost.toFixed(2)).toBe('12.00');
    expect(r.discount.toFixed(2)).toBe('5.00');
    expect(r.profit.toFixed(2)).toBe('13.00');
  });
  it('percentage discount when no explicit combo price', () => {
    const r = svc.calculate(items, { discountPercent: 10 });
    expect(r.comboPrice.toFixed(2)).toBe('27.00'); // 30 -10%
  });
  it('optional items excluded unless included', () => {
    const withOpt = [...items, { unitPrice: '5.00', unitCost: '2.00', quantity: 1, optional: true }];
    expect(svc.calculate(withOpt, {}).individualSaleTotal.toFixed(2)).toBe('30.00');
    expect(svc.calculate(withOpt, { includeOptional: true }).individualSaleTotal.toFixed(2)).toBe('35.00');
  });
});
