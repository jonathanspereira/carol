import { PaymentMethod } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { CardFeeCalculationService } from './card-fee-calculation.service';
import { PaymentCalculationService } from './payment-calculation.service';
import { RefundService } from './refund.service';
export interface CreatePaymentInput {
    orderId: string;
    method: PaymentMethod;
    cardType?: 'DEBIT' | 'CREDIT' | 'NOT_APPLICABLE';
    installments?: number;
    amount: string | number;
    reference?: string;
    idempotencyKey?: string;
    cashSessionId?: string;
    confirmed?: boolean;
}
export declare class PaymentService {
    private readonly prisma;
    private readonly cardFees;
    private readonly calc;
    private readonly refunds;
    private readonly audit;
    constructor(prisma: PrismaService, cardFees: CardFeeCalculationService, calc: PaymentCalculationService, refunds: RefundService, audit: AuditService);
    createPayment(companyId: string, operatorId: string, input: CreatePaymentInput): Promise<unknown>;
    confirmPix(companyId: string, operatorId: string, paymentId: string): Promise<unknown>;
    refund(companyId: string, operatorId: string, input: {
        orderId: string;
        paymentId?: string;
        amount: string | number;
        method: PaymentMethod;
        reason?: string;
        idempotencyKey?: string;
    }): Promise<unknown>;
    updatePayment(companyId: string, paymentId: string, input: {
        amount?: string | number;
        method?: PaymentMethod;
        reference?: string;
    }): Promise<unknown>;
    listByOrder(companyId: string, orderId: string): Promise<unknown>;
    recalcOrderPayment(companyId: string, orderId: string): Promise<void>;
    private accountFor;
}
