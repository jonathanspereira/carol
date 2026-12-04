import { Decimal } from '../../../common/utils/money';
export interface CashMovementLike {
    type: string;
    amount: string | number | Decimal;
}
export interface CashReconciliationResult {
    openingBalance: Decimal;
    cashSales: Decimal;
    cashRefunds: Decimal;
    deposits: Decimal;
    withdrawals: Decimal;
    adjustments: Decimal;
    expectedClosingBalance: Decimal;
    actualClosingBalance: Decimal;
    difference: Decimal;
    isBalanced: boolean;
}
export declare class CashReconciliationService {
    reconcile(openingBalance: string | number | Decimal, movements: CashMovementLike[], actualClosingBalance: string | number | Decimal): CashReconciliationResult;
}
