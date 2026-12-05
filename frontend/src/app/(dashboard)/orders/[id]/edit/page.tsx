'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';

interface Order { id: string; orderNumber: string; orderType: string; notes?: string | null; deliveryFee: string; customerId?: string | null; deliveryInstructions?: string | null; }

export default function EditOrderPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter(); const { success, error } = useToast();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', id], queryFn: () => api.get<Order>(`/orders/${id}`) });
  const [orderType, setOrderType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP'); const [notes, setNotes] = useState(''); const [deliveryFee, setDeliveryFee] = useState('0'); const [deliveryInstructions, setDeliveryInstructions] = useState(''); const [busy, setBusy] = useState(false);

  useEffect(() => { if (order) { setOrderType(order.orderType === 'DELIVERY' ? 'DELIVERY' : 'PICKUP'); setNotes(order.notes ?? ''); setDeliveryFee(String(order.deliveryFee ?? '0')); setDeliveryInstructions(order.deliveryInstructions ?? ''); } }, [order]);

  const save = async () => { setBusy(true); try { await api.patch(`/orders/${id}`, { orderType, notes, deliveryFee: Number(deliveryFee.replace(',', '.')), deliveryInstructions }); success('Pedido atualizado'); router.push(`/orders/${id}`); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } finally { setBusy(false); } };

  if (isLoading || !order) return <PageContainer><LoadingState /></PageContainer>;
  return <PageContainer>
    <PageHeader title={`Editar pedido ${order.orderNumber}`} breadcrumbs={[{ label: 'Pedidos', href: '/orders' }, { label: 'Editar' }]} />
    <Card><div className="grid gap-3 sm:grid-cols-2">
      <Select label="Tipo" value={orderType} onChange={(e) => setOrderType(e.target.value as 'PICKUP' | 'DELIVERY')} options={[{ value: 'PICKUP', label: 'Retirada' }, { value: 'DELIVERY', label: 'Entrega' }]} />
      <Input label="Taxa de entrega (R$)" type="number" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} />
      <div className="sm:col-span-2"><Input label="Instruções de entrega" value={deliveryInstructions} onChange={(e) => setDeliveryInstructions(e.target.value)} /></div>
      <div className="sm:col-span-2"><Input label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
    </div><div className="mt-4"><Button loading={busy} onClick={save}>Salvar alterações</Button></div></Card>
  </PageContainer>;
}
