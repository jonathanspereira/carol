'use client';
import { OrderCard, type KanbanOrder } from './OrderCard';
import { formatCurrency } from '@/lib/format';
import type { KanbanColumn as KanbanColumnDef, KanbanStage } from './stages';

export function KanbanColumn({ column, orders, onDropOrder, onAdvance, onReject, onReview, onPayment }: { column: KanbanColumnDef; orders: KanbanOrder[]; onDropOrder: (orderId: string, stage: KanbanStage) => void; onAdvance: (orderId: string, next: KanbanStage) => void; onReject: (orderId: string) => void; onReview?: (orderId: string) => void; onPayment?: (orderId: string) => void }) {
  const Icon = column.icon;
  const columnTotal = orders.reduce((a, o) => a + (Number(o.total) || 0), 0); // sum of order values in this status
  return (
    <div className={'flex min-w-[280px] flex-1 flex-col rounded-lg border bg-surface-subtle ' + column.tone}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) onDropOrder(id, column.id); }}>
      <div className="border-b border-line p-3">
        <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4" />{column.label}</span><span className="rounded-full bg-white px-2 text-xs text-ink-muted">{orders.length}</span></div>
        <p className="mt-1 text-xs font-medium text-ink-muted">{formatCurrency(columnTotal)}</p>
      </div>
      <div className="flex-1 space-y-2 p-2">
        {orders.length === 0 ? <p className="p-3 text-center text-xs text-ink-subtle">Vazio</p> : orders.map((o) => <OrderCard key={o.id} order={o} onAdvance={onAdvance} onReject={onReject} onReview={onReview} onPayment={onPayment} />)}
      </div>
    </div>
  );
}
