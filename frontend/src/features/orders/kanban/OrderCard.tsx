'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Phone, Truck, Store, Banknote, ChevronDown, ChevronUp, XCircle, Search, ArrowRight, CreditCard, Eye, Wallet, Globe } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { stageForStatus, nextStage, type OrderStatus, type KanbanStage } from './stages';

export interface KanbanOrder {
  id: string; orderNumber: string; total: string; status: string; paymentStatus: string; createdAt: string; cancellationReason?: string | null; couponCode?: string | null; couponDiscountAmount?: string | number | null;
  orderType?: string; source?: 'INTERNAL' | 'ONLINE'; amountPaid?: string;
  customer?: { name: string; phone?: string | null } | null;
  payments?: { method: string; amount: string; status?: string; changeFor?: string | null }[];
  items?: { id: string; name: string; quantity: string; total: string; unitPrice: string; customizationJson?: unknown }[];
}

const PAYMENT_PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
const ORDER_TYPE_PT: Record<string, string> = { PICKUP: 'Retirada', DELIVERY: 'Entrega' };
const ORDER_STATUS_PT: Record<string, string> = { DRAFT: 'Rascunho', PENDING: 'Pendente', CONFIRMED: 'Confirmado', IN_PREPARATION: 'Em preparo', READY: 'Pronto', OUT_FOR_DELIVERY: 'Saiu para entrega', DELIVERED: 'Entregue', COMPLETED: 'Concluído', CANCELLED: 'Cancelado' };
const PAYMENT_STATUS_PT: Record<string, string> = { PENDING: 'A cobrar', PAID: 'Pago', PARTIALLY_PAID: 'Parcialmente pago', PARTIALLY_REFUNDED: 'Parcialmente estornado', REFUNDED: 'Estornado', FAILED: 'Falhou', CANCELLED: 'Cancelado' };

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `há ${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.floor(h / 24)} d`;
}

export function OrderCard({ order, onAdvance, onReject, onReview, onPayment }: { order: KanbanOrder; onAdvance: (orderId: string, next: KanbanStage) => void; onReject: (orderId: string) => void; onReview?: (orderId: string) => void; onPayment?: (orderId: string) => void }) {
  const router = useRouter();
  const [showItems, setShowItems] = useState(false);
  const stage = stageForStatus(order.status as OrderStatus);
  const next = nextStage(stage);
  const isAnalise = stage === 'EM_ANALISE';

  const total = Number(order.total) || 0;
  const paid = Number(order.amountPaid ?? 0) || 0;
  const changeForValues = (order.payments ?? []).map((p) => Number(p.changeFor ?? 0) || 0);
  const maxChangeFor = changeForValues.length ? Math.max(...changeForValues) : 0;
  const troco = Math.max(0, paid - total, maxChangeFor - total);
  const isPaid = order.paymentStatus === 'PAID';
  const paymentStatusLabel = PAYMENT_STATUS_PT[order.paymentStatus] ?? 'A cobrar';
  const orderStatusLabel = ORDER_STATUS_PT[order.status] ?? 'Status não identificado';
  const methods = [...new Set((order.payments ?? []).map((p) => PAYMENT_PT[p.method] ?? p.method))];
  const paymentLabel = methods.length ? methods.join(', ') : '—';
  const orderType = ORDER_TYPE_PT[order.orderType ?? 'PICKUP'] ?? order.orderType ?? 'Retirada';
  const items = order.items ?? [];
  const sachePreferences = items.map((item) => {
    const customization = item.customizationJson && typeof item.customizationJson === 'object' && !Array.isArray(item.customizationJson)
      ? item.customizationJson as Record<string, unknown>
      : null;
    return typeof customization?.wantsSache === 'boolean' ? customization.wantsSache : undefined;
  }).filter((value): value is boolean => value !== undefined);
  const wantsSache = sachePreferences.length ? sachePreferences.some(Boolean) : undefined;

  return (
    <div draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', order.id)} className="cursor-grab rounded-md border border-line bg-white p-3 shadow-card transition hover:border-brand-300 active:cursor-grabbing">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate text-sm font-semibold">{order.orderNumber}</span>
          {order.source === 'ONLINE'
            ? <span title="Pedido online" aria-label="Origem: pedido online"><Globe className="h-3.5 w-3.5 shrink-0 text-brand-600" /></span>
            : <span title="Pedido interno" aria-label="Origem: pedido interno"><Store className="h-3.5 w-3.5 shrink-0 text-ink-muted" /></span>}
          {order.orderType === 'DELIVERY'
            ? <span title="Entrega" aria-label="Tipo: entrega"><Truck className="h-3.5 w-3.5 shrink-0 text-blue-600" /></span>
            : <span title="Retirada" aria-label="Tipo: retirada"><Store className="h-3.5 w-3.5 shrink-0 text-ink-muted" /></span>}
        </span>
        <span className="shrink-0 text-sm font-medium">{formatCurrency(order.total)}</span>
      </div>
      {order.couponCode && Number(order.couponDiscountAmount ?? 0) > 0 && <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px]"><Badge tone="success">Cupom {order.couponCode}</Badge><span className="text-ink-muted line-through">Antes: {formatCurrency(total + Number(order.couponDiscountAmount ?? 0))}</span><span className="text-emerald-700">Desconto: {formatCurrency(order.couponDiscountAmount ?? 0)}</span></div>}
      <div className="mt-1 flex items-center gap-1 text-[11px] text-ink-subtle"><Clock className="h-3 w-3" />{timeAgo(order.createdAt)} · {formatDateTime(order.createdAt)}</div>
      <p className="mt-2 truncate text-xs font-medium text-ink">{order.customer?.name ?? 'Balcão'}</p>
      <p className="flex items-center gap-1 text-[11px] text-ink-muted"><Phone className="h-3 w-3" />{order.customer?.phone ?? '—'}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Badge tone="neutral">{orderType}</Badge>
        <Badge tone="info"><CreditCard className="mr-1 h-3 w-3" />{paymentLabel}</Badge>
        {troco > 0 && <Badge tone="success"><Banknote className="mr-1 h-3 w-3" />Troco {formatCurrency(troco)}</Badge>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5"><Badge tone={order.status === 'CANCELLED' ? 'danger' : 'info'}>{orderStatusLabel}</Badge><Badge tone={isPaid ? 'success' : order.paymentStatus === 'REFUNDED' ? 'danger' : 'warning'}>{paymentStatusLabel}</Badge>{wantsSache !== undefined && <Badge tone={wantsSache ? 'info' : 'neutral'}>Sachê: {wantsSache ? 'Sim' : 'Não'}</Badge>}</div>
      {order.status === 'CANCELLED' && order.cancellationReason && <p className="mt-2 text-xs text-danger">Motivo: {order.cancellationReason}</p>}
      <button type="button" className="mt-2 flex items-center gap-1 text-xs text-brand-600 hover:underline" onClick={() => setShowItems((v) => !v)}>
        {showItems ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}{showItems ? 'Ver menos' : 'Ver mais'}
      </button>
      {showItems && (
        <ul className="mt-1 space-y-1 border-t border-line pt-2 text-xs">
          {items.length === 0 ? <li className="text-ink-subtle">Sem itens.</li> : items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity}× {i.name}</span><span className="text-ink-muted">{formatCurrency(i.total)}</span></li>)}
        </ul>
      )}
      <div className="mt-3 flex items-center gap-2">
        {isAnalise ? (
          <Button size="sm" variant="outline" icon={<Search className="h-3 w-3" />} onClick={() => onReview?.(order.id)} aria-label="Revisar" title="Revisar" />
        ) : next ? (
          <Button size="sm" variant="outline" icon={<ArrowRight className="h-3 w-3" />} onClick={() => onAdvance(order.id, next)} aria-label="Avançar" title="Avançar" />
        ) : null}
        {!isAnalise && <Button size="sm" variant="outline" icon={<Eye className="h-3 w-3" />} onClick={() => onReview?.(order.id)} aria-label="Ver mais" title="Ver mais" />}
        {!isAnalise && <Button size="sm" variant="outline" icon={<Wallet className="h-3 w-3" />} onClick={() => onPayment?.(order.id)} aria-label="Pagamento" title="Pagamento" />}
        {stage !== 'FINALIZADOS' && stage !== 'CANCELADOS' && <Button size="sm" variant="danger" icon={<XCircle className="h-3 w-3" />} onClick={() => onReject(order.id)} aria-label="Cancelar" title="Cancelar" />}
      </div>
    </div>
  );
}
