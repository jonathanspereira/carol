import { cn } from '@/lib/cn';
type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
const tones: Record<Tone, string> = {
  neutral: 'bg-surface-muted text-ink-muted', success: 'bg-green-100 text-green-800', warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800', info: 'bg-blue-100 text-blue-800', brand: 'bg-brand-100 text-brand-800'
};
export function Badge({ children, tone = 'neutral', className }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone], className)}>{children}</span>;
}
