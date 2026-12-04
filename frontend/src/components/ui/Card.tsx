import { cn } from '@/lib/cn';
export interface CardProps { children: React.ReactNode; className?: string; title?: string; action?: React.ReactNode; }
export function Card({ children, className, title, action }: CardProps) {
  return (
    <div className={cn('rounded-lg border border-line bg-white p-5 shadow-card', className)}>
      {(title || action) && <div className="mb-4 flex items-center justify-between"><h3 className="text-sm font-semibold text-ink">{title}</h3>{action}</div>}
      {children}
    </div>
  );
}
