import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface CardFeeRule {
  method: string;
  cardType: string;
  installments: number;
  percentageFee: string | number | Decimal; // e.g. 2.99 (=2.99%)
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

@Injectable()
export class CardFeeCalculationService {
  /**
   * Card fee NEVER changes the customer's advertised price.
   * fee = gross*pct + fixed; net = gross - fee. Non-card methods => zero fee.
   */
  calculate(grossAmount: string | number | Decimal, rule: CardFeeRule | null): CardFeeResult {
    const gross = money(toDecimal(grossAmount));
    if (!rule || !rule.active) {
      return { grossAmount: gross, feeAmount: money(0), netAmount: gross, percentageFeeApplied: money(0), fixedFeeApplied: money(0), ruleMatched: false };
    }
    const pct = toDecimal(rule.percentageFee);
    const fixed = toDecimal(rule.fixedFee);
    const percentagePart = money(gross.times(pct.div(100)));
    const fixedPart = money(fixed);
    let fee = money(percentagePart.plus(fixedPart));
    if (fee.gt(gross)) fee = gross; // never negative net
    const net = money(gross.minus(fee));
    return { grossAmount: gross, feeAmount: fee, netAmount: net, percentageFeeApplied: percentagePart, fixedFeeApplied: fixedPart, ruleMatched: true };
  }

  /** Pick best matching rule from a list for method+cardType+installments. */
  matchRule(rules: CardFeeRule[], method: string, cardType: string, installments: number): CardFeeRule | null {
    const active = rules.filter((r) => r.active && r.method === method);
    // exact match
    let match = active.find((r) => r.cardType === cardType && r.installments === installments);
    if (match) return match;
    // any installments match on cardType
    match = active.find((r) => r.cardType === cardType && r.installments <= installments) ?? active.find((r) => r.cardType === cardType);
    if (match) return match;
    return null;
  }
}
