import { Loader2, Inbox, AlertTriangle } from 'lucide-react';
export function LoadingState({ label = 'Carregando...' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 p-8 text-sm text-ink-muted"><Loader2 className="h-5 w-5 animate-spin" />{label}</div>;
}
export function EmptyState({ title = 'Nada por aqui', description, icon, action }: { title?: string; description?: string; icon?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-white p-10 text-center">
    <div className="text-ink-subtle">{icon ?? <Inbox className="h-8 w-8" />}</div><p className="text-sm font-medium text-ink">{title}</p>
    {description && <p className="text-xs text-ink-muted">{description}</p>}{action}</div>;
}
export function ErrorState({ message = 'Algo deu errado', onRetry }: { message?: string; onRetry?: () => void }) {
  return <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-line bg-white p-10 text-center">
    <AlertTriangle className="h-8 w-8 text-danger" /><p className="text-sm font-medium text-ink">{message}</p>
    {onRetry && <button onClick={onRetry} className="text-sm text-brand-600 hover:underline">Tentar novamente</button>}</div>;
}
export function Skeleton({ className }: { className?: string }) { return <div className={'animate-pulse rounded-md bg-surface-muted ' + (className ?? 'h-4 w-full')} />; }
