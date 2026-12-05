'use client';
import { OrderCard, type KanbanOrder } from './OrderCard';
import type { KanbanColumn as KanbanColumnDef, KanbanStage } from './stages';

export function KanbanColumn({ column, orders, onDropOrder, onDragStart }: { column: KanbanColumnDef; orders: KanbanOrder[]; onDropOrder: (orderId: string, stage: KanbanStage) => void; onDragStart: (id: string) => void }) {
  const Icon = column.icon;
  return (
    <div className={'flex min-w-[260px] flex-1 flex-col rounded-lg border bg-surface-subtle ' + column.tone}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); if (id) onDropOrder(id, column.id); }}>
      <div className="flex items-center justify-between border-b border-line p-3"><span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4" />{column.label}</span><span className="rounded-full bg-white px-2 text-xs text-ink-muted">{orders.length}</span></div>
      <div className="flex-1 space-y-2 p-2">
        {orders.length === 0 ? <p className="p-3 text-center text-xs text-ink-subtle">Vazio</p> : orders.map((o) => <OrderCard key={o.id} order={o} onDragStart={onDragStart} />)}
      </div>
    </div>
  );
}
