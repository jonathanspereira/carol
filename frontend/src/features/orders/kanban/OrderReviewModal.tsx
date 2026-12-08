'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { CustomerSelector } from '@/features/orders/components/CustomerSelector';
import { stageForStatus, type OrderStatus } from './stages';
import { ProductSelector, type SelectableProduct } from '@/features/orders/components/ProductSelector';

const PAY_PT: Record<string, string> = { PENDING: 'A cobrar', PARTIALLY_PAID: 'A cobrar', PAID: 'Pago', PARTIALLY_REFUNDED: 'Estorno parcial', REFUNDED: 'Estornado' };
const METHOD_PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
const TYPE_PT: Record<string, string> = { PICKUP: 'Retirada', DELIVERY: 'Entrega' };

interface OrderItem { id: string; name: string; quantity: string; unitPrice: string; total: string; productId?: string | null; discount?: string; }
interface FullOrder {
  id: string; orderNumber: string; status: string; paymentStatus: string; orderType: string; source?: 'INTERNAL' | 'ONLINE'; createdAt: string;
  subtotal: string; discountTotal: string; additionsTotal?: string; deliveryFee: string; total: string; amountPaid: string; amountRefunded?: string; notes?: string | null;
  deliveryAddressJson?: { street?: string; number?: string; neighborhood?: string; complement?: string; reference?: string } | null;
  deliveryInstructions?: string | null;
  customerId?: string | null; customer?: { name: string; phone?: string | null } | null;
  items: OrderItem[]; payments: { id: string; method: string; amount: string; status?: string; changeFor?: string | null; feeAmount?: string; netAmount?: string }[];
}
interface EditItem { productId: string; name?: string; salePrice?: string; quantity: number; }

export function OrderReviewModal({ orderId, open, onClose, onOpenPayment }: { orderId: string | null; open: boolean; onClose: () => void; onOpenPayment?: (orderId: string) => void }) {
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], enabled: !!orderId && open, queryFn: () => api.get<FullOrder>(`/orders/${orderId}`) });

  const [editMode, setEditMode] = useState(false); const [customerId, setCustomerId] = useState(''); const [items, setItems] = useState<EditItem[]>([]);
  useEffect(() => { setEditMode(false); }, [orderId, open]);
  useEffect(() => { if (order && editMode) { setCustomerId(order.customerId ?? ''); setItems(order.items.map((i) => ({ productId: i.productId ?? '', name: i.name, salePrice: i.unitPrice, quantity: Number(i.quantity) }))); } }, [order, editMode]);

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['orders-kanban'] }); qc.invalidateQueries({ queryKey: ['order', orderId] }); };
  const accept = useMutation({ mutationFn: () => api.patch(`/orders/${orderId}/status`, { status: 'IN_PREPARATION' }), onSuccess: () => { success('Pedido aceito'); invalidate(); onClose(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const acceptPay = useMutation({
    mutationFn: () => api.patch(`/orders/${orderId}/status`, { status: 'IN_PREPARATION' }),
    onSuccess: () => { invalidate(); if (orderId) onOpenPayment?.(orderId); onClose(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });
  const reject = useMutation({ mutationFn: () => api.post(`/orders/${orderId}/cancel`, { reason: 'Recusado' }), onSuccess: () => { success('Pedido cancelado'); invalidate(); onClose(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const saveEdit = useMutation({
    mutationFn: () => api.patch(`/orders/${orderId}`, { customerId: customerId || undefined, items: items.filter((i) => i.productId).map((i) => ({ productId: i.productId, quantity: i.quantity })) }),
    onSuccess: () => { success('Pedido atualizado'); invalidate(); setEditMode(false); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });

  const total = Number(order?.total ?? 0); const paid = Number(order?.amountPaid ?? 0); const remaining = Math.max(0, total - paid); const troco = Math.max(0, paid - total);
  const methods = [...new Set((order?.payments ?? []).map((p) => METHOD_PT[p.method] ?? p.method))].join(', ') || '—';
  const validItems = items.filter((i) => i.productId);

  return <Modal open={open} onClose={onClose} title={order ? <span className="flex flex-wrap items-baseline gap-2"><span>Revisar pedido {order.orderNumber}</span><span className="text-xs font-normal text-ink-muted">{formatDateTime(order.createdAt)}</span></span> : 'Revisar pedido'} className="max-w-2xl"
    footer={order ? <>
      <Button variant="outline" onClick={() => (editMode ? setEditMode(false) : setEditMode(true))}>{editMode ? 'Cancelar edição' : 'Editar'}</Button>
      {editMode ? <Button loading={saveEdit.isPending} onClick={() => saveEdit.mutate()}>Salvar</Button> : <>
        <Button variant="danger" loading={reject.isPending} onClick={() => reject.mutate()}>Recusar</Button>
        {stageForStatus((order.status as OrderStatus)) === 'EM_ANALISE' && <>
          <Button variant="outline" loading={accept.isPending} onClick={() => accept.mutate()}>Aceitar</Button>
          <Button loading={acceptPay.isPending} onClick={() => acceptPay.mutate()}>Aceitar e receber pagamento</Button>
        </>}
        {/* Pegar pagamento (abre modal de pagamento) */}
        {stageForStatus((order.status as OrderStatus)) !== 'EM_ANALISE' && <Button variant="outline" onClick={() => { if (orderId) onOpenPayment?.(orderId); onClose(); }}>Pegar pagamento</Button>}
      </>}
    </> : undefined}>
    {isLoading || !order ? <LoadingState /> : <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-2">
        {order.source === 'ONLINE' && <Badge tone="brand">Cardápio Online</Badge>}
        <Badge tone="info">{order.status}</Badge>
        <Badge tone={order.paymentStatus === 'PAID' ? 'success' : 'warning'}>{PAY_PT[order.paymentStatus] ?? order.paymentStatus}</Badge>
        <Badge tone="neutral">{TYPE_PT[order.orderType] ?? order.orderType}</Badge>
      </div>

      {editMode ? <div className="space-y-2"><CustomerSelector value={customerId} onChange={setCustomerId} /></div> : <Row label="Cliente" value={order.customer?.name ?? 'Balcão'} />}
      <Row label="Telefone" value={order.customer?.phone ?? '—'} />
      <Row label="Forma de pagamento" value={methods} />
      {order.payments.some((p) => p.changeFor) && (
        <Row label="Troco solicitado" value={`Para ${formatCurrency(order.payments.find((p) => p.changeFor)?.changeFor ?? 0)}`} />
      )}
      {order.orderType === 'DELIVERY' && order.deliveryAddressJson?.street && (
        <div className="rounded-md bg-surface-muted p-2 text-xs text-ink-muted">
          <span className="font-medium text-ink">Endereço:</span>{' '}
          {[
            order.deliveryAddressJson.street,
            order.deliveryAddressJson.number,
            order.deliveryAddressJson.neighborhood,
            order.deliveryAddressJson.complement,
            order.deliveryAddressJson.reference,
          ]
            .filter(Boolean)
            .join(', ')}
          {order.deliveryInstructions && <p className="mt-1">Instruções: {order.deliveryInstructions}</p>}
        </div>
      )}

      <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Itens</p>
        {editMode ? <div className="space-y-2">
          {items.map((it, idx) => <div key={idx} className="grid grid-cols-[1fr_80px_auto] items-end gap-2">
            <ProductSelector value={it.productId} product={it.productId ? { id: it.productId, name: it.name ?? '', salePrice: it.salePrice ?? '0' } : undefined} onChange={(p: SelectableProduct | null) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, productId: p?.id ?? '', name: p?.name, salePrice: p?.salePrice } : x)))} />
            <Input label="Qtd" type="number" min={1} value={it.quantity} onChange={(e) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))} />
            <Button size="sm" variant="outline" onClick={() => setItems((arr) => arr.filter((_, i) => i !== idx))} disabled={items.length === 1}>–</Button>
          </div>)}
          <Button size="sm" variant="outline" icon={<Plus className="h-3 w-3" />} onClick={() => setItems((arr) => [...arr, { productId: '', quantity: 1 }])} aria-label="Adicionar produto" title="Adicionar produto">Adicionar produto</Button>
        </div> : <ul className="space-y-1 rounded-md border border-line p-2">{order.items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity}× {i.name}</span><span>{formatCurrency(i.total)}</span></li>)}</ul>}</div>

      <div className="space-y-1 border-t border-line pt-2"><Row label="Subtotal" value={formatCurrency(order.subtotal)} /><Row label="Descontos" value={`- ${formatCurrency(order.discountTotal)}`} /><Row label="Taxa de entrega" value={formatCurrency(order.deliveryFee)} /><Row label="Total" value={formatCurrency(order.total)} bold /><Row label="Pago" value={formatCurrency(order.amountPaid)} /><Row label="A cobrar" value={formatCurrency(remaining)} />{troco > 0 && <Row label="Troco" value={formatCurrency(troco)} />}</div>
      {order.notes && <p className="rounded-md bg-surface-muted p-2 text-xs text-ink-muted"><span className="font-medium">Obs:</span> {order.notes}</p>}
    </div>}
  </Modal>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between gap-4 ' + (bold ? 'text-base font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
