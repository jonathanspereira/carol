'use client';
import { useParams } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { PaymentForm } from '@/features/payments/PaymentForm';
import { OrderSummary } from '@/features/orders/components/OrderSummary';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';

interface OrderItem { id: string; name: string; quantity: string; unitPrice: string; total: string; }
interface Order { id: string; orderNumber: string; status: string; paymentStatus: string; total: string; amountPaid: string; subtotal: string; discountTotal: string; deliveryFee: string; createdAt: string; items: OrderItem[]; customer?: { name: string } | null; }

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>(); const qc = useQueryClient(); const { success, error } = useToast();
  const { data, isLoading, isError } = useQuery({ queryKey: ['order', id], queryFn: () => api.get<Order>(`/orders/${id}`) });
  const pay = useMutation({ mutationFn: (body: Record<string, unknown>) => api.post('/payments', { orderId: id, ...body }), onSuccess: () => { success('Pagamento registrado'); qc.invalidateQueries({ queryKey: ['order', id] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });

  if (isLoading) return <PageContainer><LoadingState /></PageContainer>;
  if (isError || !data) return <PageContainer><ErrorState /></PageContainer>;
  const remaining = Math.max(0, Number(data.total) - Number(data.amountPaid));

  return <PageContainer>
    <PageHeader title={`Pedido ${data.orderNumber}`} description={`${data.customer?.name ?? 'Balcão'} · ${formatDateTime(data.createdAt)}`} action={<div className="flex gap-2"><Badge tone="info">{data.status}</Badge><Badge tone={data.paymentStatus === 'PAID' ? 'success' : 'warning'}>{data.paymentStatus}</Badge></div>} breadcrumbs={[{ label: 'Pedidos', href: '/orders' }, { label: data.orderNumber }]} />
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2"><Card title="Itens"><table className="w-full text-sm"><tbody className="divide-y divide-line">{data.items.map((i) => <tr key={i.id}><td className="py-2">{i.name}</td><td className="py-2 text-center">{i.quantity}</td><td className="py-2 text-right">{formatCurrency(i.unitPrice)}</td><td className="py-2 text-right font-medium">{formatCurrency(i.total)}</td></tr>)}</tbody></table></Card></div>
      <div className="space-y-4"><OrderSummary totals={{ subtotal: data.subtotal, discountTotal: data.discountTotal, deliveryFee: data.deliveryFee, total: data.total }} />
        <Card title="Pagamento"><p className="mb-2 text-sm text-ink-muted">Pago: {formatCurrency(data.amountPaid)} · Restante: {formatCurrency(remaining)}</p><PaymentForm remaining={remaining} submitting={pay.isPending} onSubmit={(d) => pay.mutate(d)} /></Card></div>
    </div>
  </PageContainer>;
}
