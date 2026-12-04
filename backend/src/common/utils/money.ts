import Decimal from 'decimal.js';
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -20, toExpPos: 20 });
export type MoneyInput = string | number | Decimal | null | undefined;
export const ZERO = new Decimal(0);
export function toDecimal(v: MoneyInput): Decimal { if (v === null || v === undefined || v === '') return new Decimal(0); return v instanceof Decimal ? v : new Decimal(v); }
export function round(v: MoneyInput, p = 2): Decimal { return toDecimal(v).toDecimalPlaces(p, Decimal.ROUND_HALF_UP); }
export function money(v: MoneyInput): Decimal { return round(v, 2); }
export function add(...vs: MoneyInput[]): Decimal { return vs.reduce<Decimal>((a, v) => a.plus(toDecimal(v)), new Decimal(0)); }
export function sub(a: MoneyInput, b: MoneyInput): Decimal { return toDecimal(a).minus(toDecimal(b)); }
export function mul(a: MoneyInput, b: MoneyInput): Decimal { return toDecimal(a).times(toDecimal(b)); }
export function div(a: MoneyInput, b: MoneyInput): Decimal { const d = toDecimal(b); if (d.isZero()) throw new Error('Division by zero'); return toDecimal(a).div(d); }
export function toMoneyString(v: MoneyInput): string { return money(v).toFixed(2); }
export function percentage(amount: MoneyInput, pct: MoneyInput): Decimal { return money(mul(amount, toDecimal(pct).div(100))); }
export { Decimal };
