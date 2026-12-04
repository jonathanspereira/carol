'use client';
import { forwardRef } from 'react';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';
export interface CurrencyInputProps { label?: string; value: string; onChange: (v: string) => void; error?: string; name?: string; }
// BRL currency input; keeps numeric string state, formats on blur.
export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(function CurrencyInput({ label, value, onChange, error, name }, ref) {
  return <div className="w-full">
    {label && <label className="mb-1 block text-sm font-medium">{label}</label>}
    <div className="relative"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">R$</span>
      <input ref={ref} name={name} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d,.-]/g, ''))}
        onBlur={() => { const n = Number(value.replace(',', '.')); if (Number.isFinite(n)) onChange(String(n)); }}
        placeholder="0,00" className={cn('h-10 w-full rounded-md border bg-white pl-9 pr-3 text-sm focus-ring', error ? 'border-danger' : 'border-line')} />
      {!value && <span className="sr-only">{formatCurrency(0)}</span>}</div>
    {error && <p className="mt-1 text-xs text-danger">{error}</p>}
  </div>;
});
