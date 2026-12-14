'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

const METHODS = [{ value: 'PIX', label: 'PIX' }, { value: 'CASH', label: 'Dinheiro' }, { value: 'DEBIT_CARD', label: 'Débito' }, { value: 'CREDIT_CARD', label: 'Crédito' }];
interface OrderItem { id: string; name: string; quantity: string; total: string; }
interface ExistingPayment { id: string; method: string; amount: string; status: string; feeAmount?: string; createdAt?: string; }
interface Order { id: string; orderNumber: string; total: string; subtotal?: string; amountPaid: string; paymentStatus: string; couponCode?: string | null; couponDiscountAmount?: string; items: OrderItem[]; payments?: ExistingPayment[]; }
interface Split { method: string; amount: number; installments: number; }
interface CouponQuote { couponCode: string; couponDiscountAmount: string; total: string; }

export function PaymentModal({ orderId, open, onClose }: { orderId: string | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], enabled: !!orderId && open, queryFn: () => api.get<Order>('/orders/' + orderId) });
  const [splits, setSplits] = useState<Split[]>([{ method: 'PIX', amount: 0, installments: 1 }]);
  const [coupon, setCoupon] = useState('');
  const [changeFor, setChangeFor] = useState('');
  const [discountType, setDiscountType] = useState<'VALUE' | 'PERCENT'>('PERCENT');
  const [discount, setDiscount] = useState(0);

  useEffect(() => { if (order) setCoupon(order.couponCode ?? ''); }, [order?.id, order?.couponCode]);
  const normalizedCoupon = coupon.trim();
  const { data: couponQuote, isFetching: couponQuoteLoading, error: couponQuoteError } = useQuery({
    queryKey: ['order-coupon-quote', orderId, normalizedCoupon],
    enabled: !!orderId && open && normalizedCoupon.length > 0,
    queryFn: async () => await api.post('/orders/' + orderId + '/coupon/quote', { couponCode: normalizedCoupon }) as CouponQuote,
    retry: false, staleTime: 0,
  });

  const baseTotal = Number(order?.total ?? 0);
  const confirmedPayments = (order?.payments ?? []).filter((payment) => ['PAID', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(payment.status));
  const paidFromPayments = confirmedPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  const paid = Math.max(Number(order?.amountPaid ?? 0), paidFromPayments);
  const discountBase = Number(order?.subtotal ?? baseTotal);
  const manualDiscountAmount = !normalizedCoupon ? (discountType === 'PERCENT' ? discountBase * discount / 100 : discount) : 0;
  const previewTotal = normalizedCoupon ? (couponQuote ? Number(couponQuote.total) : baseTotal) : Math.max(0, baseTotal - manualDiscountAmount);
  const open_ = Math.max(0, previewTotal - paid);
  const isFullyPaid = open_ <= 0.005 && previewTotal > 0;
  const splitsSum = splits.reduce((sum, split) => sum + (split.amount || 0), 0);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['orders-kanban'] });
    qc.invalidateQueries({ queryKey: ['order', orderId] });
  };
  const buildDiscountPayload = () => normalizedCoupon
    ? { couponCode: normalizedCoupon }
    : { couponCode: '', orderDiscountType: discountType, orderDiscount: discount };

  const applyDiscount = useMutation({
    mutationFn: async () => await api.patch('/orders/' + orderId, buildDiscountPayload()) as Order,
    onSuccess: (updated) => {
      qc.setQueryData(['order', orderId], updated);
      invalidate();
      success(updated.couponCode ? 'Cupom ' + updated.couponCode + ' aplicado' : 'Desconto atualizado');
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao aplicar desconto'),
  });

  const register = useMutation({
    mutationFn: async () => {
      let currentOrder = order!;
      if (normalizedCoupon || discount > 0 || order?.couponCode) {
        currentOrder = await api.patch('/orders/' + orderId, buildDiscountPayload()) as Order;
        qc.setQueryData(['order', orderId], currentOrder);
      }
      const finalDue = Math.max(0, Number(currentOrder.total) - Number(currentOrder.amountPaid ?? 0));
      const paymentSum = splits.filter((split) => split.amount > 0).reduce((sum, split) => sum + split.amount, 0);
      if (paymentSum > finalDue + 0.001) throw new Error('A soma dos pagamentos excede o saldo atualizado de ' + formatCurrency(finalDue) + '.');
      const attemptId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'pay-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      for (const [index, split] of splits.filter((item) => item.amount > 0).entries()) {
        await api.post('/payments', {
          orderId, method: split.method, amount: split.amount,
          installments: split.method === 'CREDIT_CARD' ? split.installments : 1,
          cardType: split.method === 'CREDIT_CARD' ? 'CREDIT' : split.method === 'DEBIT_CARD' ? 'DEBIT' : 'NOT_APPLICABLE',
          confirmed: split.method !== 'PIX', idempotencyKey: attemptId + '-' + index,
          ...(split.method === 'CASH' && changeFor.trim() ? { changeFor: Number(changeFor.replace(',', '.')) || 0 } : {}),
        });
      }
    },
    onSuccess: () => { success('Pagamento registrado'); invalidate(); onClose(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao registrar pagamento'),
  });

  const confirmPix = useMutation({
    mutationFn: async (paymentId: string) => await api.post('/payments/' + paymentId + '/confirm-pix', {}),
    onSuccess: () => {
      success('Recebimento do Pix confirmado');
      invalidate();
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao confirmar recebimento do Pix'),
  });

  const setSplit = (index: number, patch: Partial<Split>) => setSplits((items) => items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const quoteInvalid = normalizedCoupon.length > 0 && (!couponQuote || couponQuoteLoading || !!couponQuoteError);

  return <Modal open={open} onClose={onClose} title={order ? 'Pagamento · ' + order.orderNumber : 'Pagamento'} className="max-w-2xl"
    footer={order ? <>
      <Button variant="outline" onClick={() => applyDiscount.mutate()} loading={applyDiscount.isPending} disabled={quoteInvalid}>Aplicar desconto</Button>
      <Button onClick={() => register.mutate()} loading={register.isPending} disabled={splitsSum <= 0 || register.isPending || isFullyPaid || open_ <= 0 || quoteInvalid}>Registrar pagamento</Button>
    </> : undefined}>
    {isLoading || !order ? <LoadingState /> : <div className="space-y-4 text-sm">
      <div className="rounded-md border border-line bg-surface-muted p-3">
        <Row label="Total do pedido" value={formatCurrency(previewTotal)} />
        <Row label="Desconto" value={'- ' + formatCurrency(couponQuote?.couponDiscountAmount ?? order.couponDiscountAmount ?? manualDiscountAmount)} />
        {(couponQuote?.couponCode ?? order.couponCode) && <Row label="Cupom" value={couponQuote?.couponCode ?? order.couponCode ?? ''} />}
        <Row label="Pago" value={formatCurrency(paid)} />
        <div className="border-t border-line pt-1"><Row label="Valor em aberto" value={formatCurrency(open_)} bold /></div>
        {normalizedCoupon && couponQuoteLoading && <p className="text-xs text-ink-muted">Validando cupom…</p>}
        {normalizedCoupon && couponQuoteError && <p className="text-xs text-danger">{couponQuoteError instanceof Error ? couponQuoteError.message : 'Cupom inválido'}</p>}
      </div>

      {(order.payments?.length ?? 0) > 0 && <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Pagamentos já registrados</p><ul className="space-y-1 rounded-md border border-line p-2">{order.payments!.map((payment) => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2"><span>{METHODS.find((method) => method.value === payment.method)?.label ?? payment.method} <span className="text-xs text-ink-muted">· {payment.status === 'PAID' ? 'Confirmado' : payment.status === 'PENDING' ? 'Aguardando confirmação' : payment.status === 'PARTIALLY_REFUNDED' ? 'Parcialmente estornado' : payment.status === 'REFUNDED' ? 'Estornado' : payment.status}</span></span><span className="flex items-center gap-2">{formatCurrency(Number(payment.amount))}{payment.method === 'PIX' && payment.status === 'PENDING' && <Button size="sm" onClick={() => confirmPix.mutate(payment.id)} loading={confirmPix.isPending && confirmPix.variables === payment.id} disabled={confirmPix.isPending}>Confirmar recebimento</Button>}</span></li>)}</ul></div>}

      <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Produtos do pedido</p><ul className="space-y-1 rounded-md border border-line p-2">{order.items.map((item) => <li key={item.id} className="flex justify-between gap-2"><span>{item.quantity}× {item.name}</span><span>{formatCurrency(item.total)}</span></li>)}</ul></div>

      <div className="grid gap-2 sm:grid-cols-3">
        <Input label="Cupom de desconto" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Código" />
        <Select label="Desconto em" disabled={!!normalizedCoupon} value={discountType} onChange={(e) => setDiscountType(e.target.value as 'VALUE' | 'PERCENT')} options={[{ value: 'PERCENT', label: 'Porcentagem (%)' }, { value: 'VALUE', label: 'Valor (R$)' }]} />
        <Input label={discountType === 'PERCENT' ? 'Desconto (%)' : 'Desconto (R$)'} disabled={!!normalizedCoupon} type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
      </div>

      <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Forma de pagamento</p>
        <div className="space-y-2">
          {splits.map((split, index) => <div key={index} className="grid grid-cols-[1fr_110px_70px_auto] items-end gap-2">
            <Select label="Método" value={split.method} onChange={(e) => setSplit(index, { method: e.target.value })} options={METHODS} />
            <Input label="Valor" type="number" step="0.01" value={split.amount} onChange={(e) => setSplit(index, { amount: Number(e.target.value) })} />
            {split.method === 'CREDIT_CARD' ? <Input label="x" type="number" min={1} value={split.installments} onChange={(e) => setSplit(index, { installments: Number(e.target.value) })} /> : <span />}
            <Button size="sm" variant="outline" onClick={() => setSplits((items) => items.filter((_, i) => i !== index))} disabled={splits.length === 1}>–</Button>
          </div>)}
          <Button size="sm" variant="outline" onClick={() => setSplits((items) => [...items, { method: 'CASH', amount: Math.max(0, Math.round((open_ - splitsSum) * 100) / 100), installments: 1 }])}>+ Adicionar forma de pagamento</Button>
        </div>
        <p className="mt-1 text-xs text-ink-muted">Soma dos pagamentos: {formatCurrency(splitsSum)}</p>
      </div>
      {splits.some((split) => split.method === 'CASH' && split.amount > 0) && <div className="grid gap-2 sm:grid-cols-2"><Input label="Recebido em dinheiro (para troco)" type="number" step="0.01" min={0} value={changeFor} onChange={(e) => setChangeFor(e.target.value)} placeholder="Opcional" /></div>}
      <Badge tone={isFullyPaid ? 'success' : 'warning'}>{isFullyPaid ? 'Pago' : paid > 0 ? 'Parcialmente pago' : 'A cobrar'}</Badge>
      {isFullyPaid && <p className="text-xs text-emerald-700">Este pedido já possui pagamento registrado. Um novo registro está bloqueado.</p>}
    </div>}
  </Modal>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
