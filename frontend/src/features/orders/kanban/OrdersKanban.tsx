'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { KANBAN_COLUMNS, stageForStatus, type KanbanStage, type OrderStatus } from './stages';
import { KanbanColumn } from './KanbanColumn';
import type { KanbanOrder } from './OrderCard';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';

export function OrdersKanban({ search }: { search: string }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['orders-kanban', search],
    queryFn: () => api.get<{ data: KanbanOrder[] } | KanbanOrder[]>(`/orders?pageSize=100${search ? `&search=${encodeURIComponent(search)}` : ''}`).then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const orders = data ?? [];

  const move = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => api.patch(`/orders/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders-kanban'] }),
  });

  const onDropOrder = (orderId: string, stage: KanbanStage) => {
    const col = KANBAN_COLUMNS.find((c) => c.id === stage);
    if (!col) return;
    const current = orders.find((o) => o.id === orderId);
    if (current && stageForStatus(current.status as OrderStatus) === stage) return; // no-op
    move.mutate({ id: orderId, status: col.dropStatus });
  };

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (!orders.length) return <EmptyState title="Nenhum pedido" description="Crie um pedido com + NOVO PEDIDO." />;

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {KANBAN_COLUMNS.map((col) => (
        <KanbanColumn key={col.id} column={col} orders={orders.filter((o) => stageForStatus(o.status as OrderStatus) === col.id)} onDropOrder={onDropOrder} onDragStart={() => undefined} />
      ))}
    </div>
  );
}
