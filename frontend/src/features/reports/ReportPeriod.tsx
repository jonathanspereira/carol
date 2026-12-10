'use client';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { formatInTimeZone } from 'date-fns-tz';

export type PeriodPreset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'prev-month' | 'custom';
export interface PeriodRange { from: string; to: string; }
export interface PeriodState { preset: PeriodPreset; custom: PeriodRange; }

export const DEFAULT_TIMEZONE = 'America/Recife';

export function fmtLocal(d: Date, timezone: string): string { try { return formatInTimeZone(d, timezone || DEFAULT_TIMEZONE, 'yyyy-MM-dd'); } catch { return d.toISOString().slice(0, 10); } }

export function todayLocal(timezone: string, now = new Date()): string { return fmtLocal(now, timezone); }

export function addDays(dateStr: string, days: number): string { const [y, m, d] = dateStr.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); dt.setUTCDate(dt.getUTCDate() + days); return dt.toISOString().slice(0, 10); }

export function isValidLocalDate(s: string): boolean { if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const [y, m, d] = s.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d; }

function startOfMonth(dateStr: string): string { return `${dateStr.slice(0, 7)}-01`; }
function endOfMonth(dateStr: string): string { const [y, m] = dateStr.split('-').map(Number); const dt = new Date(Date.UTC(y, m, 0)); return dt.toISOString().slice(0, 10); }
function prevMonthRange(dateStr: string): PeriodRange { const [y, m] = dateStr.split('-').map(Number); const f = new Date(Date.UTC(y, m - 2, 1)); const from = f.toISOString().slice(0, 10); return { from, to: endOfMonth(from) }; }

export function periodToRange(p: PeriodState, timezone: string = DEFAULT_TIMEZONE): PeriodRange {
  const today = todayLocal(timezone);
  switch (p.preset) {
    case 'today': return { from: today, to: today };
    case 'yesterday': { const y = addDays(today, -1); return { from: y, to: y }; }
    case '7d': return { from: addDays(today, -6), to: today };
    case '30d': return { from: addDays(today, -29), to: today };
    case 'month': return { from: startOfMonth(today), to: today };
    case 'prev-month': return prevMonthRange(today);
    case 'custom': return p.custom;
  }
}

export function validatePeriodRange(r: PeriodRange): string | null { if (!r.from || !r.to) return 'Informe início e fim.'; if (!isValidLocalDate(r.from) || !isValidLocalDate(r.to)) return 'Datas inválidas.'; if (r.from > r.to) return 'Início não pode ser após o fim.'; return null; }

export function periodLabel(p: PeriodState, timezone: string = DEFAULT_TIMEZONE): string { const r = periodToRange(p, timezone); return `${r.from} → ${r.to}`; }

const PRESET_OPTIONS = [
  { value: 'today', label: 'Hoje' }, { value: 'yesterday', label: 'Ontem' }, { value: '7d', label: 'Últimos 7 dias' }, { value: '30d', label: 'Últimos 30 dias' },
  { value: 'month', label: 'Este mês' }, { value: 'prev-month', label: 'Mês anterior' }, { value: 'custom', label: 'Período personalizado' },
];

export function ReportPeriodFilter({ value, onChange, timezone = DEFAULT_TIMEZONE }: { value: PeriodState; onChange: (p: PeriodState) => void; timezone?: string }) {
  const range = periodToRange(value, timezone); const err = value.preset === 'custom' ? validatePeriodRange(value.custom) : null;
  return <div className="flex flex-wrap items-end gap-2">
    <div className="w-48"><Select label="Período" value={value.preset} onChange={(e) => onChange({ ...value, preset: e.target.value as PeriodPreset })} options={PRESET_OPTIONS} /></div>
    {value.preset === 'custom' && <>
      <div className="w-40"><Input label="Início" type="date" value={value.custom.from} onChange={(e) => onChange({ ...value, custom: { ...value.custom, from: e.target.value } })} /></div>
      <div className="w-40"><Input label="Fim" type="date" value={value.custom.to} onChange={(e) => onChange({ ...value, custom: { ...value.custom, to: e.target.value } })} /></div>
    </>}
    <span className="text-xs text-ink-muted">{range.from} → {range.to} · {timezone}</span>
    {err && <span className="text-xs text-danger" role="alert">{err}</span>}
  </div>;
}
