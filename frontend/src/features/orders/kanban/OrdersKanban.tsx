'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { API_BASE_URL } from '@/config';
import { KANBAN_COLUMNS, stageForStatus, dropStatusFor, type KanbanStage, type OrderStatus } from './stages';
import { KanbanColumn } from './KanbanColumn';
import { OrderReviewModal } from './OrderReviewModal';
import { PaymentModal } from './PaymentModal';
import type { KanbanOrder } from './OrderCard';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useEffect, useState } from 'react';
import { useOrderNotifications } from '@/features/orders/useOrderNotifications';

type OrdersView = 'today' | 'pending' | 'history' | 'cancelled';
const VIEW_TABS: { id: OrdersView; label: string }[] = [
  { id: 'today', label: 'Hoje' },
  { id: 'pending', label: 'Pendências' },
  { id: 'history', label: 'Histórico' },
  { id: 'cancelled', label: 'Cancelados' },
];

export function OrdersKanban({ search }: { search: string }) {
  const qc = useQueryClient();
  const [view, setView] = useState<OrdersView>('today');
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders-kanban', view, search],
    queryFn: () => api.get<{ data: KanbanOrder[] } | KanbanOrder[]>(`/orders?view=${view}&pageSize=100${search ? `&search=${encodeURIComponent(search)}` : ''}`).then((r) => (Array.isArray(r) ? r : r.data)),
    refetchInterval: 30000,
    refetchIntervalInBackground: true,
  });
  const orders = data ?? [];
  const { soundBlocked } = useOrderNotifications(orders, view === 'today' && !isLoading && !isError);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['orders-kanban'] });
    qc.invalidateQueries({ queryKey: ['orders'] });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let es: EventSource | null = null;
    const reconcile = () => invalidate();
    try {
      es = new EventSource(`${API_BASE_URL}/orders/stream`, { withCredentials: true });
      es.addEventListener('order.created', reconcile as EventListener);
      es.onopen = reconcile;
      es.onerror = () => { /* polling fallback remains active */ };
    } catch { /* SSE unavailable; polling fallback */ }
    return () => { try { es?.close(); } catch { /* ignore */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc]);

  const listKey = ['orders-kanban', view, search] as const;
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/orders/${id}/status`, { status }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ['orders-kanban'] });
      const prev = qc.getQueryData<KanbanOrder[]>(listKey);
      qc.setQueryData<KanbanOrder[]>(listKey, (old) => (old ?? []).map((o) => (o.id === id ? { ...o, status } : o)));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(listKey, ctx.prev); },
    onSettled: invalidate,
  });
  const reject = useMutation({
    mutationFn: (id: string) => api.post(`/orders/${id}/cancel`, { reason: 'Recusado' }),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['orders-kanban'] });
      const prev = qc.getQueryData<KanbanOrder[]>(listKey);
      qc.setQueryData<KanbanOrder[]>(listKey, (old) => (old ?? []).map((o) => (o.id === id ? { ...o, status: 'CANCELLED' } : o)));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(listKey, ctx.prev); },
    onSettled: invalidate,
  });

  const goStage = (orderId: string, stage: KanbanStage) => {
    const status = dropStatusFor(stage);
    if (status) move.mutate({ id: orderId, status });
  };
  const onDropOrder = (orderId: string, stage: KanbanStage) => {
    const current = orders.find((o) => o.id === orderId);
    if (current && stageForStatus(current.status as OrderStatus) === stage) return;
    goStage(orderId, stage);
  };
  const columns = view === 'cancelled'
    ? KANBAN_COLUMNS.filter((col) => col.id === 'CANCELADOS')
    : KANBAN_COLUMNS.filter((col) => col.id !== 'CANCELADOS');

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="Visualização dos pedidos">
        {VIEW_TABS.map((tab) => (
          <button key={tab.id} type="button" role="tab" aria-selected={view === tab.id} onClick={() => setView(tab.id)}
            className={`rounded-md border px-3 py-2 text-sm font-medium transition ${view === tab.id ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-line bg-white text-ink-muted hover:bg-surface-muted'}`}>
            {tab.label}
          </button>
        ))}
      </div>
      {view === 'today' && soundBlocked && <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-warning">Sons bloqueados pelo navegador. Interaja com a página para ativar notificações.</p>}
      {isLoading ? <LoadingState /> : isError ? <ErrorState onRetry={() => refetch()} /> : !orders.length ? (
        <EmptyState title={view === 'today' ? 'Nenhum pedido hoje' : view === 'pending' ? 'Nenhuma pendência antiga' : view === 'history' ? 'Nenhum pedido no histórico' : 'Nenhum pedido cancelado'} description={view === 'today' ? 'Os novos pedidos de hoje aparecerão aqui.' : 'Não há pedidos nesta visualização.'} />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {columns.map((col) => <KanbanColumn key={col.id} column={col} orders={orders.filter((o) => stageForStatus(o.status as OrderStatus) === col.id)} onDropOrder={onDropOrder} onAdvance={goStage} onReject={(id) => reject.mutate(id)} onReview={(id) => setReviewId(id)} onPayment={(id) => setPaymentId(id)} />)}
        </div>
      )}
      <OrderReviewModal orderId={reviewId} open={!!reviewId} onClose={() => setReviewId(null)} onOpenPayment={(id) => setPaymentId(id)} />
      <PaymentModal orderId={paymentId} open={!!paymentId} onClose={() => setPaymentId(null)} />
    </>
  );
}
