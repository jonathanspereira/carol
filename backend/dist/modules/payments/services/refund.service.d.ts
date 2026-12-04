import { Decimal } from '../../../common/utils/money';
import { PaymentCalculationService, PaymentStatus } from './payment-calculation.service';
export interface RefundContext {
    orderTotal: string | number | Decimal;
    netReceived: string | number | Decimal;
    alreadyRefunded: string | number | Decimal;
    refundAmount: string | number | Decimal;
}
export interface RefundResult {
    refundAmount: Decimal;
    newAmountRefunded: Decimal;
    newPaymentStatus: PaymentStatus;
    requiresCashOut: boolean;
}
export declare class RefundService {
    private readonly payments;
    constructor(payments: PaymentCalculationService);
    validateAndCompute(ctx: RefundContext, methodIsCash: boolean): RefundResult;
}
