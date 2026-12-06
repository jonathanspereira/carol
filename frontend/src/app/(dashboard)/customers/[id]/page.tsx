'use client';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Badge } from '@/components/ui/Badge';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { PeriodFilter, periodToRange, type Period } from '@/features/customers/PeriodFilter';

interface Customer { id: string; name: string; phone?: string; email?: string; cpf?: string; }
interface Order { id: string; orderNumber: string; total: string; status: string; paymentStatus: string; createdAt: string; }

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>(); const [period, setPeriod] = useState<Period>({ from: '', to: '', month: '' }); const range = periodToRange(period);
  const qs = new URLSearchParams(Object.entries(range).filter(([, v]) => !!v) as [string, string][]).toString();
  const customer = useQuery({ queryKey: ['customer', id], queryFn: () => api.get<Customer>(`/customers/${id}`) });
  const orders = useQuery({ queryKey: ['customer-orders', id, range], queryFn: () => api.get<Order[]>(`/customers/${id}/orders${qs ? `?${qs}` : ''}`) });
  const list = orders.data ?? []; const totalSpent = list.reduce((a, o) => a + Number(o.total), 0);

  return <PageContainer>
    <PageHeader title={customer.data?.name ?? 'Cliente'} description={customer.data?.phone ?? ''} breadcrumbs={[{ label: 'Clientes', href: '/customers' }, { label: customer.data?.name ?? '' }]} />
    <Card title="Histórico de compras" className="mb-4"><div className="mb-3"><PeriodFilter period={period} onChange={setPeriod} /></div>
      <p className="mb-2 text-sm text-ink-muted">{list.length} pedidos · total {formatCurrency(totalSpent)}</p>
      {orders.isLoading ? <LoadingState /> : orders.isError ? <ErrorState /> : list.length === 0 ? <EmptyState title="Nenhuma compra no período" /> :
        <DataTable rowKey={(o) => o.id} data={list} columns={[{ key: 'orderNumber', header: 'Nº' }, { key: 'createdAt', header: 'Data', render: (o) => formatDateTime(o.createdAt) }, { key: 'total', header: 'Valor', render: (o) => formatCurrency(o.total) }, { key: 'status', header: 'Operação', render: (o) => <Badge tone="info">{o.status}</Badge> }, { key: 'paymentStatus', header: 'Pagamento', render: (o) => <Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'warning'}>{o.paymentStatus === 'PAID' ? 'Pago' : 'A cobrar'}</Badge> }]} />}
    </Card>
  </PageContainer>;
}
