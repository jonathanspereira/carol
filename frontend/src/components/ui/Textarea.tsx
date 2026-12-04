import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> { label?: string; error?: string; }

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, error, className, id, ...props }, ref) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="w-full">
      {label && <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">{label}</label>}
      <textarea ref={ref} id={inputId} aria-invalid={!!error} className={cn('min-h-[88px] w-full rounded-md border bg-white px-3 py-2 text-sm focus-ring', error ? 'border-danger' : 'border-line', className)} {...props} />
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
});
