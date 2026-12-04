'use client';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useState } from 'react';

interface Summary { totalRevenue: string; dailyAverageRevenue: string; totalCosts: string; laborCosts: string; profit: string; totalInvestments: string; repaidInvestments: string; outstandingInvestments: string; currentAvailableBalance: string; cardFees: string; }

export default function FinancialPage() {
  const [tab, setTab] = useState('resumo');
  const { data, isLoading, isError } = useQuery({ queryKey: ['financial-summary'], queryFn: () => api.get<Summary>('/financial/summary') });
  const kpis = data ? [
    { label: 'Receita total', value: data.totalRevenue }, { label: 'Média diária', value: data.dailyAverageRevenue }, { label: 'Custos totais', value: data.totalCosts },
    { label: 'Custos de mão de obra', value: data.laborCosts }, { label: 'Lucro', value: data.profit }, { label: 'Investimentos totais', value: data.totalInvestments },
    { label: 'Investimentos reembolsados', value: data.repaidInvestments }, { label: 'Investimentos em aberto', value: data.outstandingInvestments }, { label: 'Saldo disponível', value: data.currentAvailableBalance }
  ] : [];
  return <PageContainer>
    <PageHeader title="Financeiro" description="Receitas, despesas, investimentos e saldos" />
    <Tabs value={tab} onChange={setTab} tabs={[{ value: 'resumo', label: 'Resumo' }, { value: 'despesas', label: 'Despesas' }, { value: 'investimentos', label: 'Investimentos' }]} />
    <div className="mt-4">
      {tab === 'resumo' && (isLoading ? <LoadingState /> : isError ? <ErrorState /> : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{kpis.map((k) => <Card key={k.label}><p className="text-xs text-ink-muted">{k.label}</p><p className="text-lg font-semibold">{formatCurrency(k.value)}</p></Card>)}</div>)}
      {tab === 'despesas' && <Card><p className="text-sm text-ink-muted">Registre despesas operacionais. Equipamentos são investimentos, não despesas. Taxas de cartão são despesas financeiras.</p></Card>}
      {tab === 'investimentos' && <Card><p className="text-sm text-ink-muted">Investimentos pessoais são separados da receita; reembolsos reduzem o saldo em aberto.</p></Card>}
    </div>
  </PageContainer>;
}
