'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { formatCurrency, formatNumber } from '@/lib/format';
import Link from 'next/link';

interface Ranking { customerId: string; name: string; phone?: string | null; orderCount: number; totalSpent: number; }
export function CustomerRanking({ range }: { range: { from?: string; to?: string } }) {
  const qs = new URLSearchParams(Object.entries(range).filter(([, v]) => !!v) as [string, string][]).toString();
  const { data, isLoading, isError } = useQuery({ queryKey: ['customer-ranking', range], queryFn: () => api.get<Ranking[]>(`/customers/ranking${qs ? `?${qs}` : ''}`) });
  const rows = (data ?? []).map((r, i) => ({ ...r, totalSpent: r.totalSpent, rank: i + 1 }));
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; if (!rows.length) return <EmptyState title="Sem pedidos no período" />;
  return <DataTable rowKey={(r) => r.customerId} data={rows} columns={[
    { key: 'rank', header: '#' }, { key: 'name', header: 'Cliente', render: (r) => <Link href={`/customers/${r.customerId}`} className="text-brand-600 hover:underline">{r.name}</Link> },
    { key: 'phone', header: 'Telefone', render: (r) => r.phone ?? '—' }, { key: 'orderCount', header: 'Pedidos', render: (r) => formatNumber(r.orderCount) }, { key: 'totalSpent', header: 'Total gasto', render: (r) => formatCurrency(r.totalSpent) }]} />;
}
