'use client';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency, formatDateTime } from '@/lib/format';

export interface KanbanOrder {
  id: string; orderNumber: string; total: string; status: string; paymentStatus: string; createdAt: string;
  customer?: { name: string } | null;
}

const PAY_PT: Record<string, string> = { PENDING: 'Não pago', PARTIALLY_PAID: 'Parcial', PAID: 'Pago', PARTIALLY_REFUNDED: 'Estorno parcial', REFUNDED: 'Estornado' };

export function OrderCard({ order, onDragStart }: { order: KanbanOrder; onDragStart: (id: string) => void }) {
  const router = useRouter();
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.setData('text/plain', order.id); onDragStart(order.id); }} onClick={() => router.push(`/orders/${order.id}`)}
      className="cursor-pointer rounded-md border border-line bg-white p-3 shadow-card transition hover:border-brand-300">
      <div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{order.orderNumber}</span><span className="text-sm font-medium">{formatCurrency(order.total)}</span></div>
      <p className="mt-1 truncate text-xs text-ink-muted">{order.customer?.name ?? 'Balcão'}</p>
      <div className="mt-2 flex items-center justify-between"><Badge tone={order.paymentStatus === 'PAID' ? 'success' : 'warning'}>{PAY_PT[order.paymentStatus] ?? order.paymentStatus}</Badge><span className="text-[10px] text-ink-subtle">{formatDateTime(order.createdAt)}</span></div>
    </div>
  );
}
