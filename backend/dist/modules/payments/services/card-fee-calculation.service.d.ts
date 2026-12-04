import { Decimal } from '../../../common/utils/money';
export interface CardFeeRule {
    method: string;
    cardType: string;
    installments: number;
    percentageFee: string | number | Decimal;
    fixedFee: string | number | Decimal;
    active: boolean;
}
export interface CardFeeResult {
    grossAmount: Decimal;
    feeAmount: Decimal;
    netAmount: Decimal;
    percentageFeeApplied: Decimal;
    fixedFeeApplied: Decimal;
    ruleMatched: boolean;
}
export declare class CardFeeCalculationService {
    calculate(grossAmount: string | number | Decimal, rule: CardFeeRule | null): CardFeeResult;
    matchRule(rules: CardFeeRule[], method: string, cardType: string, installments: number): CardFeeRule | null;
}
