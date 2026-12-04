'use client';
import { useRouter } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { OrderForm } from '@/features/orders/OrderForm';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';

export default function NewOrderPage() {
  const router = useRouter(); const { success, error } = useToast();
  const onSubmit = async (data: Record<string, unknown>) => {
    if (!(data.items as unknown[])?.length) { error('Adicione ao menos um item.'); return; }
    try { const order = await api.post<{ id: string }>('/orders', data); success('Pedido criado!'); router.push(`/orders/${order.id}`); } catch (e) { error(e instanceof Error ? e.message : 'Erro ao criar pedido'); }
  };
  return <PageContainer><PageHeader title="Novo pedido" breadcrumbs={[{ label: 'Pedidos', href: '/orders' }, { label: 'Novo' }]} /><OrderForm onSubmit={onSubmit} /></PageContainer>;
}
