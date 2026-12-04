import { Decimal } from '../../../common/utils/money';
export interface PricingLineInput {
    unitPrice: string | number | Decimal;
    quantity: string | number | Decimal;
    discount?: string | number | Decimal;
    additions?: string | number | Decimal;
}
export interface LineTotal {
    lineTotal: Decimal;
    gross: Decimal;
    discount: Decimal;
    additions: Decimal;
}
export interface OrderTotals {
    subtotal: Decimal;
    discountTotal: Decimal;
    additionsTotal: Decimal;
    deliveryFee: Decimal;
    total: Decimal;
}
export declare class OrderPricingService {
    computeLineTotal(input: PricingLineInput): LineTotal;
    computeOrderTotals(lines: PricingLineInput[], opts?: {
        deliveryFee?: string | number | Decimal;
        orderDiscount?: string | number | Decimal;
    }): OrderTotals;
    computeProfit(total: string | number | Decimal, costTotal: string | number | Decimal): {
        profit: Decimal;
        marginPercent: Decimal;
    };
}
