'use client';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { API_BASE_URL } from '@/config';
import { ReportPeriodFilter, periodToRange, periodLabel, type PeriodState } from '@/features/reports/ReportPeriod';

const TABS = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'vendas', label: 'Vendas' },
  { value: 'cupons', label: 'Cupons' },
  { value: 'utm', label: 'UTM' },
  { value: 'clientes', label: 'Clientes' },
  { value: 'historico', label: 'Histórico de Pedidos' },
];

export default function ReportsPage() {
  const [tab, setTab] = useState('resumo');
  const [period, setPeriod] = useState<PeriodState>({ preset: '30d', custom: { from: '', to: '' } });
  const range = periodToRange(period);
  const qs = `from=${range.from}&to=${range.to}`;
  const exportCsv = () => { window.open(`${API_BASE_URL}/reports/sales?${qs}&format=csv`, '_blank'); };
  return <PageContainer>
    <PageHeader title="Relatórios" description="Período, vendas, cupons, UTM, clientes e histórico" action={<Button variant="outline" onClick={exportCsv}>Exportar CSV</Button>} />
    <div className="mb-4"><ReportPeriodFilter value={period} onChange={setPeriod} /></div>
    <div className="mb-4"><Tabs tabs={TABS} value={tab} onChange={setTab} /></div>
    <Card><p className="text-sm text-ink-muted">Relatório: {TABS.find((t) => t.value === tab)?.label}. Período {periodLabel(period)}. Os dados vêm da API; período aplicado a todas as abas.</p></Card>
  </PageContainer>;
}
