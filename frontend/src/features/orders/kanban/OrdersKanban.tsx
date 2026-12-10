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

export function OrdersKanban({ search }: { search: string }) {
  const qc = useQueryClient();
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders-kanban', search],
    queryFn: () => api.get<{ data: KanbanOrder[] } | KanbanOrder[]>(`/orders?pageSize=100${search ? `&search=${encodeURIComponent(search)}` : ''}`).then((r) => (Array.isArray(r) ? r : r.data)),
    refetchInterval: 30000, // reliable polling fallback + reconnection reconciliation; SSE pushes instantly
    refetchIntervalInBackground: true,
  });
  const orders = data ?? [];
  // incoming ONLINE order sound + dedup + autoplay; `initialized` prevents replaying existing orders on refresh
  const { soundBlocked } = useOrderNotifications(orders, !isLoading && !isError);

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['orders-kanban'] }); qc.invalidateQueries({ queryKey: ['orders'] }); };

  // Real-time incoming-order events (SSE) scoped server-side to verified companyId; no replay of existing; no status events.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let es: EventSource | null = null;
    const reconcile = () => invalidate();
    try {
      es = new EventSource(`${API_BASE_URL}/orders/stream`, { withCredentials: true });
      es.addEventListener('order.created', reconcile as EventListener);
      es.onopen = reconcile; // re-fetch on (re)connection; `useOrderNotifications` dedups already-seen ids; no sound replay
      es.onerror = () => { /* EventSource auto-reconnects; `refetchInterval` polling continues; no duplicate sound */ };
    } catch { /* SSE unavailable; polling fallback */ }
    return () => { try { es?.close(); } catch { /* ignore */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc]);
  const listKey = ['orders-kanban', search] as const;

  // OPTIMISTIC status change: update UI first (fast), then CONFIRM in DB; rollback on error.
  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/orders/${id}/status`, { status }),
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: ['orders-kanban'] });
      const prev = qc.getQueryData<KanbanOrder[]>(listKey);
      qc.setQueryData<KanbanOrder[]>(listKey, (old) => (old ?? []).map((o) => (o.id === id ? { ...o, status } : o)));
      return { prev };
    },
    onError: (_e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(listKey, ctx.prev); }, // rollback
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

  const goStage = (orderId: string, stage: KanbanStage) => { const status = dropStatusFor(stage); if (status) move.mutate({ id: orderId, status }); };
  const onDropOrder = (orderId: string, stage: KanbanStage) => { const current = orders.find((o) => o.id === orderId); if (current && stageForStatus(current.status as OrderStatus) === stage) return; goStage(orderId, stage); };

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (!orders.length) return <EmptyState title="Nenhum pedido" description="Crie um pedido com + NOVO PEDIDO." />;

  return (
    <>
      {soundBlocked && <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-warning">Sons bloqueados pelo navegador. Interaja com a página para ativar notificações.</p>}
      <div className="flex gap-3 overflow-x-auto pb-4">
        {KANBAN_COLUMNS.map((col) => <KanbanColumn key={col.id} column={col} orders={orders.filter((o) => stageForStatus(o.status as OrderStatus) === col.id)} onDropOrder={onDropOrder} onAdvance={goStage} onReject={(id) => reject.mutate(id)} onReview={(id) => setReviewId(id)} onPayment={(id) => setPaymentId(id)} />)}
      </div>
      <OrderReviewModal orderId={reviewId} open={!!reviewId} onClose={() => setReviewId(null)} onOpenPayment={(id) => setPaymentId(id)} />
      <PaymentModal orderId={paymentId} open={!!paymentId} onClose={() => setPaymentId(null)} />
    </>
  );
}
