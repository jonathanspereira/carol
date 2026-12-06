'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';

const PAY_PT: Record<string, string> = { PENDING: 'A cobrar', PARTIALLY_PAID: 'A cobrar', PAID: 'Pago', PARTIALLY_REFUNDED: 'Estorno parcial', REFUNDED: 'Estornado' };
const METHOD_PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
const TYPE_PT: Record<string, string> = { PICKUP: 'Retirada', DELIVERY: 'Entrega' };

interface FullOrder {
  id: string; orderNumber: string; status: string; paymentStatus: string; orderType: string; createdAt: string;
  subtotal: string; discountTotal: string; additionsTotal?: string; deliveryFee: string; total: string; amountPaid: string; amountRefunded?: string; notes?: string | null;
  customer?: { name: string; phone?: string | null } | null;
  items: { id: string; name: string; quantity: string; unitPrice: string; total: string; discount?: string }[];
  payments: { id: string; method: string; amount: string; feeAmount?: string; netAmount?: string }[];
}

export function OrderReviewModal({ orderId, open, onClose }: { orderId: string | null; open: boolean; onClose: () => void }) {
  const router = useRouter(); const qc = useQueryClient(); const { success, error } = useToast();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], enabled: !!orderId && open, queryFn: () => api.get<FullOrder>(`/orders/${orderId}`) });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['orders-kanban'] }); qc.invalidateQueries({ queryKey: ['order', orderId] }); };
  const accept = useMutation({ mutationFn: () => api.patch(`/orders/${orderId}/status`, { status: 'IN_PREPARATION' }), onSuccess: () => { success('Pedido aceito'); invalidate(); onClose(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const acceptPay = useMutation({ mutationFn: () => api.patch(`/orders/${orderId}/status`, { status: 'IN_PREPARATION' }), onSuccess: () => { invalidate(); onClose(); router.push(`/orders/${orderId}`); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const reject = useMutation({ mutationFn: () => api.post(`/orders/${orderId}/cancel`, { reason: 'Recusado' }), onSuccess: () => { success('Pedido cancelado'); invalidate(); onClose(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });

  const total = Number(order?.total ?? 0); const paid = Number(order?.amountPaid ?? 0); const remaining = Math.max(0, total - paid); const troco = Math.max(0, paid - total);
  const methods = [...new Set((order?.payments ?? []).map((p) => METHOD_PT[p.method] ?? p.method))].join(', ') || '—';

  return (
    <Modal open={open} onClose={onClose} title={order ? `Revisar pedido ${order.orderNumber}` : 'Revisar pedido'} className="max-w-2xl"
      footer={order ? <>
        <Button variant="outline" onClick={() => router.push(`/orders/${order.id}/edit`)}>Editar</Button>
        <Button variant="danger" loading={reject.isPending} onClick={() => reject.mutate()}>Recusar</Button>
        <Button variant="outline" loading={accept.isPending} onClick={() => accept.mutate()}>Aceitar</Button>
        <Button loading={acceptPay.isPending} onClick={() => acceptPay.mutate()}>Aceitar e receber pagamento</Button>
        <Button variant="outline" onClick={() => router.push(`/orders/${order.id}`)}>Pegar pagamento</Button>
        <Button variant="outline" onClick={() => router.push(`/orders/${order.id}`)}>Editar pagamento</Button>
      </> : undefined}>
      {isLoading || !order ? <LoadingState /> : (
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge tone="info">{order.status}</Badge><Badge tone={order.paymentStatus === 'PAID' ? 'success' : 'warning'}>{PAY_PT[order.paymentStatus] ?? order.paymentStatus}</Badge><Badge tone="neutral">{TYPE_PT[order.orderType] ?? order.orderType}</Badge></div>
          <Row label="Nº pedido" value={order.orderNumber} /><Row label="Criado em" value={formatDateTime(order.createdAt)} />
          <Row label="Cliente" value={order.customer?.name ?? 'Balcão'} /><Row label="Telefone" value={order.customer?.phone ?? '—'} />
          <Row label="Forma de pagamento" value={methods} />

          <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Itens</p>
            <ul className="space-y-1 rounded-md border border-line p-2">{order.items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity}× {i.name}</span><span>{formatCurrency(i.total)}</span></li>)}</ul></div>

          <div className="space-y-1 border-t border-line pt-2">
            <Row label="Subtotal" value={formatCurrency(order.subtotal)} /><Row label="Descontos" value={`- ${formatCurrency(order.discountTotal)}`} />
            <Row label="Taxa de entrega" value={formatCurrency(order.deliveryFee)} /><Row label="Total" value={formatCurrency(order.total)} bold />
            <Row label="Pago" value={formatCurrency(order.amountPaid)} /><Row label="A cobrar" value={formatCurrency(remaining)} />
            {troco > 0 && <Row label="Troco" value={formatCurrency(troco)} />}
          </div>
          {order.notes && <p className="rounded-md bg-surface-muted p-2 text-xs text-ink-muted"><span className="font-medium">Obs:</span> {order.notes}</p>}
        </div>
      )}
    </Modal>
  );
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between gap-4 ' + (bold ? 'text-base font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
