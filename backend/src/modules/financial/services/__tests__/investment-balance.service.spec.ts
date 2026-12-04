import { InvestmentBalanceService } from '../investment-balance.service';

describe('InvestmentBalanceService', () => {
  const svc = new InvestmentBalanceService();
  it('outstanding = amount - repayments, never negative', () => {
    const inv = { amount: '1000.00', repayments: [{ amount: '200.00' }, { amount: '300.00' }] };
    expect(svc.repaid(inv).toFixed(2)).toBe('500.00');
    expect(svc.outstanding(inv).toFixed(2)).toBe('500.00');
    expect(svc.outstanding({ amount: '100', repayments: [{ amount: '150' }] }).toFixed(2)).toBe('0.00');
  });
  it('totals', () => {
    const t = svc.totals([{ amount: '100', repayments: [{ amount: '40' }] }, { amount: '50', repayments: [] }]);
    expect(t.totalInvestments.toFixed(2)).toBe('150.00');
    expect(t.repaidInvestments.toFixed(2)).toBe('40.00');
    expect(t.outstandingInvestments.toFixed(2)).toBe('110.00');
  });
});
