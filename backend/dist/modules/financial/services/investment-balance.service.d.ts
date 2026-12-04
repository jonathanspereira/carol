import { Decimal } from '../../../common/utils/money';
export interface InvestmentLike {
    amount: string | number | Decimal;
    repayments?: Array<{
        amount: string | number | Decimal;
    }>;
}
export interface InvestmentTotals {
    totalInvestments: Decimal;
    repaidInvestments: Decimal;
    outstandingInvestments: Decimal;
}
export declare class InvestmentBalanceService {
    repaid(inv: InvestmentLike): Decimal;
    outstanding(inv: InvestmentLike): Decimal;
    totals(invs: InvestmentLike[]): InvestmentTotals;
}
