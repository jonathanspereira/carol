import { FinancialSummaryService } from '../financial-summary.service';
import { InvestmentBalanceService } from '../investment-balance.service';

describe('FinancialSummaryService', () => {
  const svc = new FinancialSummaryService(new InvestmentBalanceService());

  it('separates cash flow from profit; investments not operating expenses', () => {
    const s = svc.summarize({
      revenue: '1000.00', costs: '200.00', laborCosts: '150.00', cardFees: '30.00', refunds: '50.00', days: 10,
      investments: [{ amount: '500.00', repayments: [{ amount: '200.00' }] }],
      cashBalance: '300.00', bankBalance: '700.00', pixReceived: '100.00'
    });
    expect(s.totalRevenue.toFixed(2)).toBe('950.00'); // revenue - refunds
    expect(s.profit.toFixed(2)).toBe('570.00'); // 950 -200 -150 -30 ; investments NOT subtracted
    expect(s.dailyAverageRevenue.toFixed(2)).toBe('95.00');
    expect(s.totalInvestments.toFixed(2)).toBe('500.00');
    expect(s.repaidInvestments.toFixed(2)).toBe('200.00');
    expect(s.outstandingInvestments.toFixed(2)).toBe('300.00');
    expect(s.currentAvailableBalance.toFixed(2)).toBe('1100.00'); // liquid, not profit
  });
  it('days min 1', () => {
    expect(svc.summarize({ revenue: '10', costs: '0', laborCosts: '0', days: 0, investments: [] }).dailyAverageRevenue.toFixed(2)).toBe('10.00');
  });
});
