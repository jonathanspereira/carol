'use client';
import { useEffect, useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { StoreData } from './StoreData';
import { StoreHours } from './StoreHours';
import { StoreDelivery } from './StoreDelivery';
import { StorePayment } from './StorePayment';
import { CustosFixos } from './CustosFixos';
import { StoreUsers } from './StoreUsers';
import { useAuth } from '@/features/auth/AuthProvider';
import FinancePage from '@/app/(dashboard)/financeiro/page';
import { FinancialDailySummary } from './FinancialDailySummary';
import { PricingSettings } from './PricingSettings';
import { RetroactiveOrders } from './RetroactiveOrders';

type Tab = 'dados' | 'horarios' | 'entrega' | 'pagamento' | 'custos' | 'usuarios' | 'financeiro' | 'resumo-financeiro' | 'precificacao' | 'pedidos-retroativos';

export const ADMIN_TABS = [
  { value: 'dados', label: 'Dados da Loja' },
  { value: 'horarios', label: 'Horários' },
  { value: 'entrega', label: 'Entrega' },
  { value: 'pagamento', label: 'Pagamento' },
  { value: 'custos', label: 'Custos Fixos' },
  { value: 'precificacao', label: 'Precificação' },
  { value: 'usuarios', label: 'Usuários' },
  { value: 'financeiro', label: 'Financeiro' },
  { value: 'resumo-financeiro', label: 'Resumo financeiro' },
  { value: 'pedidos-retroativos', label: 'Pedidos retroativos' },
];

/** Administrar Loja — store administration centralization. Reuses existing settings + users + financial APIs. */
export function AdminStore() {
  const [tab, setTab] = useState<Tab>('dados');
  const { hasPermission } = useAuth();
  const canViewFinancial = hasPermission('financial.view');
  const tabs = ADMIN_TABS.filter((item) => !['financeiro', 'resumo-financeiro'].includes(item.value) || canViewFinancial);
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    const allowed: Tab[] = ['dados', 'horarios', 'entrega', 'pagamento', 'custos', 'precificacao', 'usuarios', 'financeiro', 'resumo-financeiro', 'pedidos-retroativos'];
    if (requested && allowed.includes(requested as Tab)) setTab(requested as Tab);
  }, []);
  return <PageContainer>
    <PageHeader title="Administrar Loja" description="Configurações administrativas e operacionais da loja" />
    <div className="mb-4"><Tabs value={tab} onChange={(v) => setTab(v as Tab)} tabs={tabs} /></div>
    {tab === 'dados' && <StoreData />}
    {tab === 'horarios' && <StoreHours />}
    {tab === 'entrega' && <StoreDelivery />}
    {tab === 'pagamento' && <StorePayment />}
    {tab === 'custos' && <CustosFixos />}
    {tab === 'precificacao' && <PricingSettings />}
    {tab === 'usuarios' && <StoreUsers />}
    {tab === 'financeiro' && canViewFinancial && <FinancePage />}
    {tab === 'resumo-financeiro' && canViewFinancial && <FinancialDailySummary />}
    {tab === 'pedidos-retroativos' && <RetroactiveOrders />}
  </PageContainer>;
}
