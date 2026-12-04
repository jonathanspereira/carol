import { cn } from '@/lib/cn';
export interface SwitchProps { checked: boolean; onCheckedChange: (v: boolean) => void; label?: string; disabled?: boolean; }
export function Switch({ checked, onCheckedChange, label, disabled }: SwitchProps) {
  return (
    <label className="inline-flex items-center gap-2 text-sm text-ink">
      <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onCheckedChange(!checked)}
        className={cn('relative h-6 w-11 rounded-full transition focus-ring', checked ? 'bg-brand-600' : 'bg-line-strong', disabled && 'opacity-50')}>
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white transition', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      {label}
    </label>
  );
}
