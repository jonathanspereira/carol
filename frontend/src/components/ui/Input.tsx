import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> { label?: string; error?: string; hint?: string; }

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ label, error, hint, className, id, ...props }, ref) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">{label}</label>}
      <input ref={ref} id={inputId} aria-invalid={!!error} aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn('h-10 w-full rounded-md border bg-white px-3 text-sm text-ink placeholder:text-ink-subtle focus-ring', error ? 'border-danger' : 'border-line', className)} {...props} />
      {hint && !error && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      {error && <p id={`${inputId}-error`} className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
});
