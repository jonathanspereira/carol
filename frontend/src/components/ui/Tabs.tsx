'use client';
import { cn } from '@/lib/cn';
export interface Tab { value: string; label: string; }
export function Tabs({ tabs, value, onChange }: { tabs: Tab[]; value: string; onChange: (v: string) => void }) {
  return <div className="flex gap-1 border-b border-line" role="tablist">
    {tabs.map((t) => <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
      className={cn('-mb-px border-b-2 px-4 py-2 text-sm font-medium', value === t.value ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-muted hover:text-ink')}>{t.label}</button>)}
  </div>;
}
