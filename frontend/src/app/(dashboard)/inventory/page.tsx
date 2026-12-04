'use client';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';

interface Inv { id: string; currentQuantity: string; minQuantity: string; unit: string; ingredient?: { name: string }; product?: { name: string }; }
export default function InventoryPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['inventory'], queryFn: () => api.get<{ items: Inv[]; alerts: Inv[] }>('/inventory') });
  const items = data?.items ?? [];
  return <PageContainer>
    <PageHeader title="Estoque" description="Movimentações e alertas de estoque mínimo" />
    {isLoading ? <LoadingState /> : isError ? <ErrorState /> : items.length === 0 ? <EmptyState title="Nenhum item em estoque" /> :
      <DataTable rowKey={(i) => i.id} data={items} columns={[
        { key: 'name', header: 'Item', render: (i) => i.ingredient?.name ?? i.product?.name ?? '—' },
        { key: 'qty', header: 'Quantidade', render: (i) => `${formatNumber(i.currentQuantity)} ${i.unit}` },
        { key: 'min', header: 'Mínimo', render: (i) => formatNumber(i.minQuantity) },
        { key: 'status', header: 'Status', render: (i) => Number(i.currentQuantity) <= Number(i.minQuantity) ? <Badge tone="danger">Baixo</Badge> : <Badge tone="success">OK</Badge> }
      ]} />}
  </PageContainer>;
}
