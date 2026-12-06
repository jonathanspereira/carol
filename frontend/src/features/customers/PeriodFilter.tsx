'use client';
import { Input } from '@/components/ui/Input';
export interface Period { from: string; to: string; month: string; }
export function PeriodFilter({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  const set = (k: keyof Period, v: string) => onChange({ ...period, [k]: v });
  return <div className="flex flex-wrap items-end gap-2">
    <div className="w-44"><Input label="Mês" type="month" value={period.month} onChange={(e) => set('month', e.target.value)} /></div>
    <div className="w-40"><Input label="De" type="date" value={period.from} onChange={(e) => set('from', e.target.value)} /></div>
    <div className="w-40"><Input label="Até" type="date" value={period.to} onChange={(e) => set('to', e.target.value)} /></div>
  </div>;
}
// derive query range: explicit from/to OR month
export function periodToRange(p: Period): { from?: string; to?: string } {
  if (p.from || p.to) return { from: p.from || undefined, to: p.to || undefined };
  if (p.month) { const [y, m] = p.month.split('-').map(Number); const last = new Date(y, m, 0).getDate(); return { from: `${p.month}-01`, to: `${p.month}-${String(last).padStart(2, '0')}` }; }
  return {};
}
