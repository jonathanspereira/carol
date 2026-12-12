'use client';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Button } from '@/components/ui/Button';
import { API_BASE_URL } from '@/config';
import { api } from '@/lib/api';
import { ReportPeriodFilter, periodToRange, periodLabel, validatePeriodRange, type PeriodState } from '@/features/reports/ReportPeriod';
import { ResumoView, VendasView, CostStructureView, CuponsView, UtmView, ClientesView, HistoricoView } from '@/features/reports/ReportsViews';

const TABS = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'vendas', label: 'Vendas' },
  { value: 'custos', label: 'Custos por venda' },
  { value: 'cupons', label: 'Cupons' },
  { value: 'utm', label: 'UTM' },
  { value: 'clientes', label: 'Clientes' },
  { value: 'historico', label: 'Histórico de Pedidos' },
];

export default function ReportsPage() {
  const [tab, setTab] = useState('resumo');
  const [period, setPeriod] = useState<PeriodState>({ preset: '30d', custom: { from: '', to: '' } });
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<{ timezone?: string }>('/settings').catch(() => ({ timezone: 'America/Recife' })) });
  const timezone = settings?.timezone || 'America/Recife';

  const range = useMemo(() => periodToRange(period, timezone), [period, timezone]);
  const periodError = period.preset === 'custom' ? validatePeriodRange(period.custom) : null;
  const qs = `from=${range.from}&to=${range.to}`;
  const safeQs = periodError ? '' : qs;

  const exportCsv = () => { if (periodError) return; const path = tab === 'historico' ? 'history' : 'sales'; window.open(`${API_BASE_URL}/reports/${path}?${qs}&format=csv`, '_blank'); };

  return <PageContainer>
    <PageHeader title="Relatórios" description="Período, vendas, cupons, UTM, clientes e histórico" action={<Button variant="outline" onClick={exportCsv} disabled={!!periodError}>Exportar CSV</Button>} />
    <div className="mb-4"><ReportPeriodFilter value={period} onChange={setPeriod} timezone={timezone} /></div>
    {periodError && <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-xs text-danger" role="alert">{periodError}</p>}
    <div className="mb-4"><Tabs tabs={TABS} value={tab} onChange={setTab} /></div>
    <p className="mb-4 text-xs text-ink-muted">Período selecionado: {periodLabel(period, timezone)} · Fuso: {timezone}</p>
    {!periodError && safeQs && (
      <>
        {tab === 'resumo' && <ResumoView qs={safeQs} timezone={timezone} />}
        {tab === 'vendas' && <VendasView qs={safeQs} />}
        {tab === 'custos' && <CostStructureView qs={safeQs} />}
        {tab === 'cupons' && <CuponsView qs={safeQs} />}
        {tab === 'utm' && <UtmView qs={safeQs} />}
        {tab === 'clientes' && <ClientesView qs={safeQs} />}
        {tab === 'historico' && <HistoricoView qs={safeQs} timezone={timezone} />}
      </>
    )}
  </PageContainer>;
}
