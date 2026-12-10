'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { DataTable } from '@/components/ui/DataTable';
import { SearchInput } from '@/components/ui/SearchInput';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { CustomerRanking } from '@/features/customers/CustomerRanking';
import { PeriodFilter, periodToRange, type Period } from '@/features/customers/PeriodFilter';
import { LoyaltyAdminPanel } from '@/features/loyalty/LoyaltyAdminPanel';

interface Customer { id: string; name: string; phone?: string; email?: string; cpf?: string; }

export default function CustomersPage() {
  const [tab, setTab] = useState('clientes');
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Period>({ from: '', to: '', month: '' });
  const range = periodToRange(period);

  const { data, isLoading, isError } = useQuery({ queryKey: ['customers', search], queryFn: () => api.get<{ data: Customer[] } | Customer[]>(`/customers?pageSize=100${search ? `&search=${encodeURIComponent(search)}` : ''}`).then((r) => (Array.isArray(r) ? r : r.data)) });
  const customers = data ?? [];

  return <PageContainer>
    <PageHeader title="Clientes" description="Cadastro, histórico de compras, ranking e filtro por período/mês" />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'clientes', label: 'Clientes' }, { value: 'ranking', label: 'Ranking de pedidos' }, { value: 'fidelidade', label: 'Fidelidade' }]} />
      <PeriodFilter period={period} onChange={setPeriod} />
    </div>

    {tab === 'fidelidade' ? <LoyaltyAdminPanel /> : tab === 'ranking' ? <CustomerRanking range={range} /> : <>
      <div className="mb-3 max-w-sm"><SearchInput value={search} onChange={setSearch} placeholder="Buscar nome, telefone, CPF..." /></div>
      {isLoading ? <LoadingState /> : isError ? <ErrorState /> : customers.length === 0 ? <EmptyState title="Nenhum cliente" /> :
        <DataTable rowKey={(c) => c.id} data={customers} onRowClick={(c) => undefined} columns={[
          { key: 'name', header: 'Nome', render: (c) => <Link href={`/customers/${c.id}`} className="text-brand-600 hover:underline">{c.name}</Link> },
          { key: 'phone', header: 'Telefone', render: (c) => c.phone ?? '—' }, { key: 'email', header: 'E-mail', render: (c) => c.email ?? '—' }, { key: 'cpf', header: 'CPF', render: (c) => c.cpf ?? '—' }]} />}
    </>}
  </PageContainer>;
}
