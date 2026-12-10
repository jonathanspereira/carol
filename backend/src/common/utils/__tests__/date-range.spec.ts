import { BadRequestException } from '@nestjs/common';
import { addDaysLocal, isValidLocalDate, localDatesInRange, resolveDateRange, todayLocal, zonedToUtc } from '../date-range';

describe('resolveDateRange', () => {
  const tz = 'America/Recife'; // UTC-3 no DST

  it('inclusive `to` day: converts local start → UTC, exclusive end at next local midnight', () => {
    // Dec 1 2026 – Dec 9 2026 store-local
    const r = resolveDateRange({ from: '2026-12-01', to: '2026-12-09', timezone: tz });
    expect(r.start.toISOString()).toBe('2026-12-01T03:00:00.000Z'); // local midnight = UTC-3
    expect(r.end.toISOString()).toBe('2026-12-10T03:00:00.000Z');   // start of Dec 10 local; `lt`
    // an order at 23:59 local on Dec 9 (= 02:59 UTC Dec 10) is inside
    const orderLateOnTo = new Date('2026-12-10T02:59:00.000Z');
    expect(orderLateOnTo >= r.start && orderLateOnTo < r.end).toBe(true);
    // order at Dec 10 local 00:01 excluded
    const orderNextDay = new Date('2026-12-10T03:01:00.000Z');
    expect(orderNextDay < r.end).toBe(false);
    // order Dec 9 23:59 local (02:59 UTC Dec 10) - `toISOString` slicing would have missed it
  });

  it('single-day period', () => { const r = resolveDateRange({ from: '2026-12-09', to: '2026-12-09', timezone: tz }); expect(r.end.getTime() - r.start.getTime()).toBe(86400000); });

  it('rejects invalid dates and inverted ranges', () => { expect(() => resolveDateRange({ from: '2026-13-01', to: '2026-12-09' })).toThrow(BadRequestException); expect(() => resolveDateRange({ from: '2026-12-32', to: '2026-12-09' })).toThrow(BadRequestException); expect(() => resolveDateRange({ from: 'nope', to: 'x' })).toThrow(BadRequestException); expect(() => resolveDateRange({ from: '2026-12-09', to: '2026-12-01' })).toThrow(BadRequestException); expect(isValidLocalDate('2026-02-30')).toBe(false); expect(isValidLocalDate('2026-02-28')).toBe(true); });

  it('respects store timezone boundaries', () => { const ny = resolveDateRange({ from: '2026-12-09', to: '2026-12-09', timezone: 'America/New_York' }); expect(ny.start.toISOString()).toBe('2026-12-09T05:00:00.000Z'); expect(ny.end.toISOString()).toBe('2026-12-10T05:00:00.000Z'); });

  it('defaults + helpers', () => { expect(todayLocal(tz)).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(addDaysLocal('2026-12-31', 1)).toBe('2027-01-01'); expect(localDatesInRange('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']); expect(zonedToUtc('2026-12-09', '00:00', tz).toISOString()).toBe('2026-12-09T03:00:00.000Z'); });
});
