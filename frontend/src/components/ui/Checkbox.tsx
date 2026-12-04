import { forwardRef, type InputHTMLAttributes } from 'react';
export interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> { label?: string; }
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, className, ...props }, ref) {
  return (<label className="inline-flex items-center gap-2 text-sm text-ink"><input ref={ref} type="checkbox" className={'h-4 w-4 rounded border-line text-brand-600 focus-ring ' + (className ?? '')} {...props} />{label}</label>);
});
