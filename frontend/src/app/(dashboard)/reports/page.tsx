'use client';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { API_BASE_URL } from '@/config';

const TABS = [
  { value: 'sales', label: 'Vendas' }, { value: 'orders', label: 'Pedidos' }, { value: 'payments', label: 'Pagamentos' }, { value: 'cash', label: 'Caixa' },
  { value: 'products', label: 'Produtos' }, { value: 'inventory', label: 'Estoque' }, { value: 'expenses', label: 'Despesas' }, { value: 'profit-loss', label: 'DRE' },
  { value: 'investments', label: 'Investimentos' }, { value: 'card-fees', label: 'Taxas de cartão' }
];
export default function ReportsPage() {
  const [tab, setTab] = useState('sales');
  const exportCsv = () => { const token = ''; window.open(`${API_BASE_URL}/reports/${tab}?format=csv${token ? `&access_token=${token}` : ''}`, '_blank'); };
  return <PageContainer>
    <PageHeader title="Relatórios" description="Filtros por período, método, produto e categoria" action={<Button variant="outline" onClick={exportCsv}>Exportar CSV</Button>} />
    <Tabs tabs={TABS} value={tab} onChange={setTab} />
    <div className="mt-4"><Card><p className="text-sm text-ink-muted">Relatório: {TABS.find((t) => t.value === tab)?.label}. Os dados vêm da API e podem ser filtrados por período. Exportação CSV disponível.</p></Card></div>
  </PageContainer>;
}
