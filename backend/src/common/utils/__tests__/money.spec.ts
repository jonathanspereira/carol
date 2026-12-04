import { money, add, sub, mul, div, percentage, toDecimal, round } from '../money';

describe('money (decimal-safe)', () => {
  it('avoids floating point errors', () => {
    expect(money(0.1).plus(money(0.2)).toFixed(2)).toBe('0.30');
    expect(add(0.1, 0.2).toFixed(2)).toBe('0.30');
    expect(money(1.005).toFixed(2)).toBe('1.01'); // HALF_UP
  });
  it('handles string inputs', () => {
    expect(add('100.50', '0.01').toFixed(2)).toBe('100.51');
    expect(sub('100.00', '0.01').toFixed(2)).toBe('99.99');
    expect(mul('19.99', '3').toFixed(2)).toBe('59.97');
    expect(div('10', '4').toFixed(4)).toBe('2.5000');
  });
  it('percentage', () => {
    expect(percentage(100, 2.99).toFixed(2)).toBe('2.99');
    expect(percentage('100.00', '10').toFixed(2)).toBe('10.00');
  });
  it('null/undefined -> 0', () => {
    expect(toDecimal(null).toFixed(2)).toBe('0.00');
    expect(toDecimal(undefined).toFixed(2)).toBe('0.00');
  });
  it('round', () => {
    expect(round('1.005', 2).toFixed(2)).toBe('1.01');
    expect(round('1.004', 2).toFixed(2)).toBe('1.00');
  });
});
