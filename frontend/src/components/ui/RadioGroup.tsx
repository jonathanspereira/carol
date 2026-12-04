'use client';
export interface RadioOption { value: string; label: string; }
export function RadioGroup({ name, value, onChange, options }: { name: string; value: string; onChange: (v: string) => void; options: RadioOption[] }) {
  return <div className="flex flex-col gap-2">{options.map((o) => <label key={o.value} className="inline-flex items-center gap-2 text-sm"><input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="h-4 w-4 text-brand-600 focus-ring" />{o.label}</label>)}</div>;
}
