import { Decimal } from '../../../common/utils/money';
export interface ComboItemInput {
    unitPrice: string | number | Decimal;
    unitCost: string | number | Decimal;
    quantity: string | number | Decimal;
    optional?: boolean;
}
export interface ComboCalc {
    individualSaleTotal: Decimal;
    comboPrice: Decimal;
    totalCost: Decimal;
    discount: Decimal;
    profit: Decimal;
    profitMarginPercent: Decimal;
}
export declare class ComboPricingService {
    calculate(items: ComboItemInput[], opts?: {
        comboPrice?: string | number | Decimal | null;
        discountPercent?: string | number | Decimal;
        includeOptional?: boolean;
    }): ComboCalc;
}
