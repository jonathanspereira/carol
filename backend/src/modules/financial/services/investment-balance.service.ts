import { Injectable } from '@nestjs/common';
import { Decimal, toDecimal, money } from '../../../common/utils/money';

export interface InvestmentLike {
  amount: string | number | Decimal;
  repayments?: Array<{ amount: string | number | Decimal }>;
}

export interface InvestmentTotals {
  totalInvestments: Decimal;
  repaidInvestments: Decimal;
  outstandingInvestments: Decimal;
}

@Injectable()
export class InvestmentBalanceService {
  repaid(investment: InvestmentLike): Decimal {
    return money((investment.repayments ?? []).reduce<Decimal>((acc, r) => acc.plus(toDecimal(r.amount)), new Decimal(0)));
  }

  outstanding(investment: InvestmentLike): Decimal {
    const o = money(toDecimal(investment.amount).minus(this.repaid(investment)));
    return o.isNegative() ? money(0) : o;
  }

  totals(investments: InvestmentLike[]): InvestmentTotals {
    let total = new Decimal(0);
    let repaid = new Decimal(0);
    for (const inv of investments) {
      total = total.plus(toDecimal(inv.amount));
      repaid = repaid.plus(this.repaid(inv));
    }
    total = money(total);
    repaid = money(repaid);
    return { totalInvestments: total, repaidInvestments: repaid, outstandingInvestments: money(total.minus(repaid)) };
  }
}
