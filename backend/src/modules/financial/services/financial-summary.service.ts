import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';
import { InvestmentBalanceService, InvestmentLike } from './investment-balance.service';

export interface FinancialSummary {
  totalRevenue: Decimal;
  dailyAverageRevenue: Decimal;
  totalCosts: Decimal;
  laborCosts: Decimal;
  profit: Decimal;
  totalInvestments: Decimal;
  repaidInvestments: Decimal;
  outstandingInvestments: Decimal;
  currentAvailableBalance: Decimal;
  cardFees: Decimal;
  refunds: Decimal;
}

export interface FinancialInputs {
  revenue: string | number | Decimal;
  costs: string | number | Decimal; // operating expenses excluding investments
  laborCosts: string | number | Decimal;
  cardFees?: string | number | Decimal;
  refunds?: string | number | Decimal;
  days: number; // number of days in range for daily average
  cashBalance?: string | number | Decimal;
  bankBalance?: string | number | Decimal;
  pixReceived?: string | number | Decimal; // already net of refunds; counted in balance not revenue double
  investments: InvestmentLike[];
}

@Injectable()
export class FinancialSummaryService {
  constructor(private readonly investments: InvestmentBalanceService) {}

  summarize(input: FinancialInputs): FinancialSummary {
    const revenue = money(toDecimal(input.revenue));
    const refunds = money(toDecimal(input.refunds ?? 0));
    const cardFees = money(toDecimal(input.cardFees ?? 0));
    const costs = money(toDecimal(input.costs));
    const labor = money(toDecimal(input.laborCosts));
    const totalRevenue = money(revenue.minus(refunds));
    // profit separates cash flow from profit; investments/transfers are NOT operating expenses
    const profit = money(totalRevenue.minus(costs).minus(labor).minus(cardFees));
    const inv = this.investments.totals(input.investments);
    const days = Math.max(1, input.days);
    const dailyAverageRevenue = money(totalRevenue.div(days));
    // available balance = liquid assets; NOT profit
    const currentAvailableBalance = money(
      toDecimal(input.cashBalance ?? 0).plus(toDecimal(input.bankBalance ?? 0)).plus(toDecimal(input.pixReceived ?? 0))
    );
    return {
      totalRevenue,
      dailyAverageRevenue,
      totalCosts: money(costs.plus(labor).plus(cardFees)),
      laborCosts: labor,
      profit,
      totalInvestments: inv.totalInvestments,
      repaidInvestments: inv.repaidInvestments,
      outstandingInvestments: inv.outstandingInvestments,
      currentAvailableBalance,
      cardFees,
      refunds
    };
  }
}
