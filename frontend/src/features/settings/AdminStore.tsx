'use client';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { Card } from '@/components/ui/Card';
import { SettingsEditor } from './SettingsEditor';
import { StoreUsers } from './StoreUsers';
import { CustosFixos } from './CustosFixos';

type Tab = 'dados' | 'horarios' | 'entrega' | 'pagamento' | 'custos' | 'usuarios';

export function AdminStore() {
  const [tab, setTab] = useState<Tab>('dados');
  return <PageContainer>
    <PageHeader title="Administrar Loja" description="Dados, horários, entrega, pagamento, custos e usuários da loja" />
    <div className="mb-4"><Tabs value={tab} onChange={(v) => setTab(v as Tab)} tabs={[
      { value: 'dados', label: 'Dados da Loja' },
      { value: 'horarios', label: 'Horários' },
      { value: 'entrega', label: 'Entrega' },
      { value: 'pagamento', label: 'Pagamento' },
      { value: 'custos', label: 'Custos Fixos' },
      { value: 'usuarios', label: 'Usuários' },
    ]} /></div>
    {tab === 'dados' && <SettingsEditor initialTab="empresa" />}
    {tab === 'horarios' && <SettingsEditor initialTab="horarios" />}
    {tab === 'entrega' && <SettingsEditor initialTab="cardapio" />}
    {tab === 'pagamento' && <SettingsEditor initialTab="cardapio" />}
    {tab === 'custos' && <CustosFixos />}
    {tab === 'usuarios' && <StoreUsers />}
  </PageContainer>;
}
