import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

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
  difference: Decimal; // actual - expected
  isBalanced: boolean;
}

@Injectable()
export class CashReconciliationService {
  /**
   * ONLY physical cash affects physical cash balance.
   * PIX and card payments are electronic receipts and are excluded here.
   * expected = opening + cashSales + deposits - withdrawals + adjustments - cashRefunds
   */
  reconcile(
    openingBalance: string | number | Decimal,
    movements: CashMovementLike[],
    actualClosingBalance: string | number | Decimal
  ): CashReconciliationResult {
    let cashSales = new Decimal(0);
    let cashRefunds = new Decimal(0);
    let deposits = new Decimal(0);
    let withdrawals = new Decimal(0);
    let adjustments = new Decimal(0);
    for (const m of movements) {
      const amount = toDecimal(m.amount);
      switch (m.type) {
        case 'CASH_SALE':
          cashSales = cashSales.plus(amount);
          break;
        case 'CASH_REFUND':
          cashRefunds = cashRefunds.plus(amount.abs());
          break;
        case 'DEPOSIT':
          deposits = deposits.plus(amount);
          break;
        case 'WITHDRAWAL':
          withdrawals = withdrawals.plus(amount.abs());
          break;
        case 'ADJUSTMENT':
          adjustments = adjustments.plus(amount);
          break;
        default:
          break; // OPENING / CLOSING are not flow movements
      }
    }
    const opening = money(toDecimal(openingBalance));
    const expected = money(opening.plus(cashSales).plus(deposits).minus(withdrawals).plus(adjustments).minus(cashRefunds));
    const actual = money(toDecimal(actualClosingBalance));
    const difference = money(actual.minus(expected));
    return {
      openingBalance: opening,
      cashSales: money(cashSales),
      cashRefunds: money(cashRefunds),
      deposits: money(deposits),
      withdrawals: money(withdrawals),
      adjustments: money(adjustments),
      expectedClosingBalance: expected,
      actualClosingBalance: actual,
      difference,
      isBalanced: difference.isZero()
    };
  }
}
