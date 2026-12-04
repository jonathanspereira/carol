import { Decimal } from '../../../common/utils/money';
export type PaymentStatus = 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED';
export interface PaymentSlice {
    amount: string | number | Decimal;
    feeAmount?: string | number | Decimal;
    refunded?: string | number | Decimal;
}
export declare class PaymentCalculationService {
    netReceived(payments: PaymentSlice[]): Decimal;
    totalRefunded(payments: PaymentSlice[]): Decimal;
    computeStatus(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded?: string | number | Decimal): PaymentStatus;
    amountRemaining(totalDue: string | number | Decimal, netReceived: string | number | Decimal, totalRefunded?: string | number | Decimal): Decimal;
    assertPaymentAllowed(totalDue: string | number | Decimal, netReceived: string | number | Decimal, amount: string | number | Decimal, allowOverpay?: boolean): void;
}
