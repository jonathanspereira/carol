'use client';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

export type PeriodPreset = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'prev-month' | 'custom';
export interface PeriodRange { from: string; to: string; }
export interface PeriodState { preset: PeriodPreset; custom: PeriodRange; }

function fmt(d: Date): string { return d.toISOString().slice(0, 10); }
export function periodToRange(p: PeriodState): PeriodRange {
  const now = new Date(); const today = fmt(now); const tz = now;
  switch (p.preset) {
    case 'today': return { from: today, to: today };
    case 'yesterday': { const y = new Date(tz); y.setDate(y.getDate() - 1); const s = fmt(y); return { from: s, to: s }; }
    case '7d': { const f = new Date(tz); f.setDate(f.getDate() - 6); return { from: fmt(f), to: today }; }
    case '30d': { const f = new Date(tz); f.setDate(f.getDate() - 29); return { from: fmt(f), to: today }; }
    case 'month': { const f = new Date(now.getFullYear(), now.getMonth(), 1); return { from: fmt(f), to: today }; }
    case 'prev-month': { const f = new Date(now.getFullYear(), now.getMonth() - 1, 1); const t = new Date(now.getFullYear(), now.getMonth(), 0); return { from: fmt(f), to: fmt(t) }; }
    case 'custom': return p.custom;
  }
}
export function periodLabel(p: PeriodState): string { const r = periodToRange(p); return `${r.from} → ${r.to}`; }

export function ReportPeriodFilter({ value, onChange }: { value: PeriodState; onChange: (p: PeriodState) => void }) {
  return <div className="flex flex-wrap items-end gap-2">
    <div className="w-44"><Select label="Período" value={value.preset} onChange={(e) => onChange({ ...value, preset: e.target.value as PeriodPreset })} options={[
      { value: 'today', label: 'Hoje' }, { value: 'yesterday', label: 'Ontem' }, { value: '7d', label: 'Últimos 7 dias' }, { value: '30d', label: 'Últimos 30 dias' },
      { value: 'month', label: 'Este mês' }, { value: 'prev-month', label: 'Mês anterior' }, { value: 'custom', label: 'Personalizado' }]} /></div>
    {value.preset === 'custom' && <>
      <div className="w-40"><Input label="Início" type="date" value={value.custom.from} onChange={(e) => onChange({ ...value, custom: { ...value.custom, from: e.target.value } })} /></div>
      <div className="w-40"><Input label="Fim" type="date" value={value.custom.to} onChange={(e) => onChange({ ...value, custom: { ...value.custom, to: e.target.value } })} /></div>
    </>}
    <span className="text-xs text-ink-muted">{periodLabel(value)}</span>
  </div>;
}
