import { Injectable } from '@nestjs/common'; import { Decimal, toDecimal, money } from '../../../common/utils/money';
export interface InvestmentLike { amount: string | number | Decimal; repayments?: Array<{ amount: string | number | Decimal }>; }
export interface InvestmentTotals { totalInvestments: Decimal; repaidInvestments: Decimal; outstandingInvestments: Decimal; }
@Injectable() export class InvestmentBalanceService {
  repaid(inv: InvestmentLike): Decimal { return money((inv.repayments ?? []).reduce<Decimal>((a, r) => a.plus(toDecimal(r.amount)), new Decimal(0))); }
  outstanding(inv: InvestmentLike): Decimal { const o = money(toDecimal(inv.amount).minus(this.repaid(inv))); return o.isNegative() ? money(0) : o; }
  totals(invs: InvestmentLike[]): InvestmentTotals { let t = new Decimal(0); let r = new Decimal(0); for (const i of invs) { t = t.plus(toDecimal(i.amount)); r = r.plus(this.repaid(i)); } t = money(t); r = money(r); return { totalInvestments: t, repaidInvestments: r, outstandingInvestments: money(t.minus(r)) }; }
}
