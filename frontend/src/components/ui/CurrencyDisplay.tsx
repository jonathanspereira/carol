import { formatCurrency } from '@/lib/format';
export function CurrencyDisplay({ value, className }: { value: number | string | null | undefined; className?: string }) {
  return <span className={className}>{formatCurrency(value)}</span>;
}
