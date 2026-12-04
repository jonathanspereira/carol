import { CardFeeCalculationService } from '../card-fee-calculation.service';

describe('CardFeeCalculationService', () => {
  const svc = new CardFeeCalculationService();
  const rule = { method: 'CREDIT_CARD', cardType: 'CREDIT', installments: 1, percentageFee: 2.99, fixedFee: 0.50, active: true };

  it('fee = gross*pct + fixed; net = gross - fee; advertised price unchanged', () => {
    const r = svc.calculate('100.00', rule);
    expect(r.grossAmount.toFixed(2)).toBe('100.00');
    expect(r.feeAmount.toFixed(2)).toBe('3.49'); // 2.99 + 0.50
    expect(r.netAmount.toFixed(2)).toBe('96.51');
  });
  it('no rule => zero fee', () => {
    const r = svc.calculate('100.00', null);
    expect(r.feeAmount.toFixed(2)).toBe('0.00');
    expect(r.netAmount.toFixed(2)).toBe('100.00');
  });
  it('fee never exceeds gross', () => {
    const r = svc.calculate('0.10', { ...rule, fixedFee: 5 });
    expect(r.feeAmount.toFixed(2)).toBe('0.10');
    expect(r.netAmount.toFixed(2)).toBe('0.00');
  });
  it('matchRule prefers exact installments', () => {
    const rules = [rule, { ...rule, installments: 3, percentageFee: 5 }];
    expect(svc.matchRule(rules, 'CREDIT_CARD', 'CREDIT', 3)?.percentageFee).toBe(5);
    expect(svc.matchRule(rules, 'CREDIT_CARD', 'CREDIT', 1)?.percentageFee).toBe(2.99);
  });
});
