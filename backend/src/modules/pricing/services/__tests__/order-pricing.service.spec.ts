import { OrderPricingService } from '../order-pricing.service';

describe('OrderPricingService', () => {
  const svc = new OrderPricingService();

  it('computes line total without floating point', () => {
    const r = svc.computeLineTotal({ unitPrice: '0.10', quantity: 3 });
    expect(r.lineTotal.toFixed(2)).toBe('0.30');
  });
  it('applies line discount and additions', () => {
    const r = svc.computeLineTotal({ unitPrice: '10.00', quantity: 2, discount: '1.00', additions: '2.00' });
    expect(r.lineTotal.toFixed(2)).toBe('21.00'); // 20 -1 +2
  });
  it('never returns negative line total', () => {
    const r = svc.computeLineTotal({ unitPrice: '1.00', quantity: 1, discount: '99.00' });
    expect(r.lineTotal.toFixed(2)).toBe('0.00');
  });
  it('computes order totals with delivery + order discount', () => {
    const t = svc.computeOrderTotals(
      [{ unitPrice: '10.00', quantity: 2 }, { unitPrice: '5.00', quantity: 1, discount: '1.00' }],
      { deliveryFee: '3.00', orderDiscount: '2.00' }
    );
    // subtotal 25; lineDisc 1; orderDisc 2 => discountTotal 3; +delivery 3
    expect(t.subtotal.toFixed(2)).toBe('25.00');
    expect(t.discountTotal.toFixed(2)).toBe('3.00');
    expect(t.deliveryFee.toFixed(2)).toBe('3.00');
    expect(t.total.toFixed(2)).toBe('25.00'); // 25-3+0+3
  });
  it('profit + margin', () => {
    const { profit, marginPercent } = svc.computeProfit('100.00', '60.00');
    expect(profit.toFixed(2)).toBe('40.00');
    expect(marginPercent.toFixed(2)).toBe('40.00');
  });
});
