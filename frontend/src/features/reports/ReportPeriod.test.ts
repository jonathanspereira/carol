import { describe, expect, it } from 'vitest';
import { periodToRange, periodLabel, validatePeriodRange, isValidLocalDate, addDays, type PeriodState } from './ReportPeriod';

const tz = 'America/Recife';
function p(preset: PeriodState['preset'], custom = { from: '', to: '' }): PeriodState { return { preset, custom }; }

describe('ReportPeriod', () => {
  it('custom period passthrough + inclusive range', () => { expect(periodToRange(p('custom', { from: '2026-12-01', to: '2026-12-09' }), tz)).toEqual({ from: '2026-12-01', to: '2026-12-09' }); expect(periodLabel(p('custom', { from: '2026-12-01', to: '2026-12-09' }), tz)).toContain('2026-12-01 → 2026-12-09'); });

  it('validates custom ranges', () => { expect(validatePeriodRange({ from: '', to: '' })).toBeTruthy(); expect(validatePeriodRange({ from: '2026-12-32', to: '2026-12-09' })).toBeTruthy(); expect(validatePeriodRange({ from: '2026-12-09', to: '2026-12-01' })).toBeTruthy(); expect(validatePeriodRange({ from: '2026-12-01', to: '2026-12-09' })).toBeNull(); expect(isValidLocalDate('2026-02-30')).toBe(false); });

  it('presets use store-local today not UTC toISOString', () => { const r = periodToRange(p('today'), tz); expect(r.from).toBe(r.to); expect(isValidLocalDate(r.from)).toBe(true); const y = periodToRange(p('yesterday'), tz); expect(y.to).toBe(y.from); expect(addDays(y.to, 1)).toBe(performToday(tz)); });

  it('7d / 30d / month / prev-month ranges', () => { const a = periodToRange(p('7d'), tz); expect(addDays(a.from, 6)).toBe(a.to); const b = periodToRange(p('30d'), tz); expect(addDays(b.from, 29)).toBe(b.to); const m = periodToRange(p('month'), tz); expect(m.from.endsWith('-01')).toBe(true); const pm = periodToRange(p('prev-month'), tz); expect(pm.from.endsWith('-01')).toBe(true); });
});

function performToday(tz: string): string { return periodToRange(p('today'), tz).to; }
