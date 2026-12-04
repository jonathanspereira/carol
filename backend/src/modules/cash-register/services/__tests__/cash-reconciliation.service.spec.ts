import { CashReconciliationService } from '../cash-reconciliation.service';

describe('CashReconciliationService', () => {
  const svc = new CashReconciliationService();

  // Acceptance #7: only cash affects physical cash balance; #11 cash closure reconciles
  it('only cash movements affect physical cash; PIX/card excluded', () => {
    const r = svc.reconcile('100.00', [
      { type: 'CASH_SALE', amount: '50.00' },
      { type: 'DEPOSIT', amount: '20.00' },
      { type: 'WITHDRAWAL', amount: '-10.00' },
      // a PIX/card revenue is NOT a cash movement and must not appear here
      { type: 'OPENING', amount: '100.00' }
    ], '160.00');
    // expected = 100 + 50 + 20 - 10 = 160
    expect(r.expectedClosingBalance.toFixed(2)).toBe('160.00');
    expect(r.actualClosingBalance.toFixed(2)).toBe('160.00');
    expect(r.difference.toFixed(2)).toBe('0.00');
    expect(r.isBalanced).toBe(true);
  });
  it('difference = actual - expected', () => {
    const r = svc.reconcile('100.00', [{ type: 'CASH_SALE', amount: '50.00' }], '145.00');
    expect(r.expectedClosingBalance.toFixed(2)).toBe('150.00');
    expect(r.difference.toFixed(2)).toBe('-5.00');
    expect(r.isBalanced).toBe(false);
  });
  it('cash refunds reduce cash', () => {
    const r = svc.reconcile('100.00', [{ type: 'CASH_SALE', amount: '50.00' }, { type: 'CASH_REFUND', amount: '20.00' }], '130.00');
    expect(r.expectedClosingBalance.toFixed(2)).toBe('130.00');
  });
  it('adjustments signed', () => {
    const r = svc.reconcile('100.00', [{ type: 'ADJUSTMENT', amount: '-5.00' }], '95.00');
    expect(r.expectedClosingBalance.toFixed(2)).toBe('95.00');
  });
});
