import { Decimal } from '../../../common/utils/money';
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
    costs: string | number | Decimal;
    laborCosts: string | number | Decimal;
    cardFees?: string | number | Decimal;
    refunds?: string | number | Decimal;
    days: number;
    cashBalance?: string | number | Decimal;
    bankBalance?: string | number | Decimal;
    pixReceived?: string | number | Decimal;
    investments: InvestmentLike[];
}
export declare class FinancialSummaryService {
    private readonly investments;
    constructor(investments: InvestmentBalanceService);
    summarize(input: FinancialInputs): FinancialSummary;
}
