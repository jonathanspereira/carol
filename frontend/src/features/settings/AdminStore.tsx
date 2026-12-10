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

type Tab = 'dados' | 'horarios' | 'entrega' | 'pagamento' | 'custos' | 'usuarios';

export const ADMIN_TABS = [
  { value: 'dados', label: 'Dados da Loja' },
  { value: 'horarios', label: 'Horários' },
  { value: 'entrega', label: 'Entrega' },
  { value: 'pagamento', label: 'Pagamento' },
  { value: 'custos', label: 'Custos Fixos' },
  { value: 'usuarios', label: 'Usuários' },
];

/** Administrar Loja — store administration centralization. Reuses existing settings + users + financial APIs. */
export function AdminStore() {
  const [tab, setTab] = useState<Tab>('dados');
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    const allowed: Tab[] = ['dados', 'horarios', 'entrega', 'pagamento', 'custos', 'usuarios'];
    if (requested && allowed.includes(requested as Tab)) setTab(requested as Tab);
  }, []);
  return <PageContainer>
    <PageHeader title="Administrar Loja" description="Configurações administrativas e operacionais da loja" />
    <div className="mb-4"><Tabs value={tab} onChange={(v) => setTab(v as Tab)} tabs={ADMIN_TABS} /></div>
    {tab === 'dados' && <StoreData />}
    {tab === 'horarios' && <StoreHours />}
    {tab === 'entrega' && <StoreDelivery />}
    {tab === 'pagamento' && <StorePayment />}
    {tab === 'custos' && <CustosFixos />}
    {tab === 'usuarios' && <StoreUsers />}
  </PageContainer>;
}
