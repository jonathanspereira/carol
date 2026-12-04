import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface SelectOption { value: string; label: string; }
export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> { label?: string; error?: string; options: SelectOption[]; placeholder?: string; }

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, error, options, placeholder, className, id, ...props }, ref) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">{label}</label>}
      <select ref={ref} id={inputId} aria-invalid={!!error} className={cn('h-10 w-full rounded-md border bg-white px-3 text-sm focus-ring', error ? 'border-danger' : 'border-line', className)} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
});
