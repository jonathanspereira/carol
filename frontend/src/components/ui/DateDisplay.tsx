import { formatDate, formatDateTime } from '@/lib/format';
export function DateDisplay({ value, withTime, className }: { value: string | number | Date | null | undefined; withTime?: boolean; className?: string }) {
  return <span className={className}>{withTime ? formatDateTime(value) : formatDate(value)}</span>;
}
