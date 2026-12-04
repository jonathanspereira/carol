'use client';
import { forwardRef } from 'react';
export interface DatePickerProps { label?: string; value: string; onChange: (v: string) => void; name?: string; error?: string; type?: 'date' | 'datetime-local'; }
export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker({ label, value, onChange, name, error, type = 'date' }, ref) {
  return <div className="w-full">{label && <label className="mb-1 block text-sm font-medium">{label}</label>}
    <input ref={ref} name={name} type={type} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-md border border-line bg-white px-3 text-sm focus-ring" />
    {error && <p className="mt-1 text-xs text-danger">{error}</p>}</div>;
});
