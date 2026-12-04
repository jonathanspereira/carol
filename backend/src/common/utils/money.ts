import Decimal from 'decimal.js';

// Decimal-safe money arithmetic. NEVER use JS floating point for money.
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -20, toExpPos: 20 });

export type MoneyInput = string | number | Decimal | null | undefined;

export const ZERO = new Decimal(0);

export function toDecimal(value: MoneyInput): Decimal {
  if (value === null || value === undefined || value === '') return new Decimal(0);
  if (value instanceof Decimal) return value;
  return new Decimal(value);
}

/** Round to N decimal places, HALF_UP. */
export function round(value: MoneyInput, places = 2): Decimal {
  return toDecimal(value).toDecimalPlaces(places, Decimal.ROUND_HALF_UP);
}

/** Round currency (2dp). */
export function money(value: MoneyInput): Decimal {
  return round(value, 2);
}

export function add(...values: MoneyInput[]): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(toDecimal(v)), new Decimal(0));
}

export function sub(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function mul(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).times(toDecimal(b));
}

export function div(a: MoneyInput, b: MoneyInput): Decimal {
  const d = toDecimal(b);
  if (d.isZero()) throw new Error('Division by zero');
  return toDecimal(a).div(d);
}

/** Serialize Decimal -> string with fixed 2dp for currency output. */
export function toMoneyString(value: MoneyInput): string {
  return money(value).toFixed(2);
}

export function toNumber(value: MoneyInput): number {
  return toDecimal(value).toNumber();
}

export function percentage(amount: MoneyInput, percent: MoneyInput): Decimal {
  return money(mul(amount, toDecimal(percent).div(100)));
}

export { Decimal };
