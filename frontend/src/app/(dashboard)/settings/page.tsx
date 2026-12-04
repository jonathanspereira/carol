'use client';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/States';
import { api } from '@/lib/api';

export default function SettingsPage() {
  const { data, isLoading } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<Record<string, unknown>>('/settings') });
  return <PageContainer>
    <PageHeader title="Configurações" description="Dados da empresa, pagamentos, custos e políticas" />
    {isLoading ? <LoadingState /> : <div className="grid gap-4 md:grid-cols-2">
      <Card title="Empresa"><p className="text-sm text-ink-muted">Nome, CNPJ, e-mail, endereço, logo, moeda (BRL), fuso horário (America/Recife), horários de funcionamento.</p></Card>
      <Card title="Pagamentos"><p className="text-sm text-ink-muted">Métodos habilitados + taxas de cartão por tipo/parcela. A taxa não muda o preço anunciado.</p></Card>
      <Card title="Custos"><p className="text-sm text-ink-muted">Margem de lucro, custos indiretos, alocação de gás/energia, numeração de pedidos.</p></Card>
      <Card title="Estoque"><p className="text-sm text-ink-muted">Quando baixar insumos no fluxo do pedido; permitir estoque negativo.</p></Card>
      <Card title="Papéis e permissões" className="md:col-span-2"><p className="text-sm text-ink-muted">Controle de acesso por papel e permissão granular, validado no backend.</p></Card>
      <pre className="md:col-span-2 max-h-48 overflow-auto rounded bg-surface-muted p-3 text-xs">{JSON.stringify(data ?? {}, null, 2)}</pre>
    </div>}
  </PageContainer>;
}
