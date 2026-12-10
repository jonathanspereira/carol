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
interface Order { id: string; orderNumber: string; total: string; subtotal?: string; discountTotal?: string; couponCode?: string | null; couponDiscountAmount?: string; amountPaid: string; paymentStatus: string; items: OrderItem[]; }
interface Split { method: string; amount: number; installments: number; }
interface CouponQuote { couponCode: string; couponDiscountAmount: string; discountTotal: string; total: string; }

export function PaymentModal({ orderId, open, onClose }: { orderId: string | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: order, isLoading } = useQuery({ queryKey: ['order', orderId], enabled: !!orderId && open, queryFn: () => api.get<Order>(`/orders/${orderId}`) });

  const [splits, setSplits] = useState<Split[]>([{ method: 'PIX', amount: 0, installments: 1 }]);
  const [coupon, setCoupon] = useState('');
  const [changeFor, setChangeFor] = useState(''); // CASH: value customer will pay / for change
  const [discountType, setDiscountType] = useState<'VALUE' | 'PERCENT'>('PERCENT');
  const [discount, setDiscount] = useState(0);
  useEffect(() => { if (order) setCoupon(order.couponCode ?? ''); }, [order?.id, order?.couponCode]);
  const normalizedCoupon = coupon.trim();
  const { data: couponQuote, isFetching: couponQuoteLoading, error: couponQuoteError } = useQuery({ queryKey: ['order-coupon-quote', orderId, normalizedCoupon], enabled: !!orderId && open && normalizedCoupon.length > 0, queryFn: () => api.post<CouponQuote>('/orders/' + orderId + '/coupon/quote', { couponCode: normalizedCoupon }), retry: false, staleTime: 0 });

  // order total AFTER coupon/discount
  const baseTotal = Number(order?.total ?? 0);
  const discountAmount = discountType === 'PERCENT' ? (baseTotal * discount) / 100 : discount;
  const totalDue = Math.max(0, baseTotal - discountAmount);
  const paid = Number(order?.amountPaid ?? 0);
  const open_ = totalDue; // valor em aberto
  const splitsSum = splits.reduce((a, s) => a + (s.amount || 0), 0);

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['orders-kanban'] }); qc.invalidateQueries({ queryKey: ['order', orderId] }); };

  const applyDiscount = useMutation({
    mutationFn: () => { const hasCoupon = !!coupon.trim(); const payload: Record<string, unknown> = hasCoupon ? { couponCode: coupon.trim() } : { couponCode: '', orderDiscountType: discountType, orderDiscount: discount }; return api.patch<Order>('/orders/' + orderId, payload); },
    onSuccess: (updated) => { qc.setQueryData(['order', orderId], updated); invalidate(); success(updated.couponCode ? 'Cupom ' + updated.couponCode + ' aplicado' : 'Desconto atualizado'); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao aplicar desconto'),
  });

  const register = useMutation({
    mutationFn: async () => {
      // apply coupon/discount first (adjust order total), then register split payments
      let currentOrder = order!;\n      if (coupon.trim() || discount > 0 || order?.couponCode) { const hasCoupon = !!coupon.trim(); const payload: Record<string, unknown> = hasCoupon ? { couponCode: coupon.trim() } : { couponCode: '', orderDiscountType: discountType, orderDiscount: discount }; currentOrder = await api.patch<Order>(`/orders/${orderId}`, payload); qc.setQueryData(['order', orderId], currentOrder); }
      const attemptId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      for (const [index, s] of splits.filter((x) => x.amount > 0).entries()) {
        await api.post('/payments', { orderId, method: s.method, amount: s.amount, installments: s.method === 'CREDIT_CARD' ? s.installments : 1, cardType: s.method === 'CREDIT_CARD' ? 'CREDIT' : s.method === 'DEBIT_CARD' ? 'DEBIT' : 'NOT_APPLICABLE', confirmed: s.method !== 'PIX', idempotencyKey: `${attemptId}-${index}`, ...(s.method === 'CASH' && changeFor.trim() ? { changeFor: Number(changeFor.replace(',', '.')) || 0 } : {}) });
      }
    },
    onSuccess: () => { success('Pagamento registrado'); invalidate(); onClose(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao registrar pagamento'),
  });

  const setSplit = (i: number, patch: Partial<Split>) => setSplits((arr) => arr.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  return <Modal open={open} onClose={onClose} title={order ? `Pagamento · ${order.orderNumber}` : 'Pagamento'} className="max-w-2xl"
    footer={order ? <>
      <Button variant="outline" onClick={() => applyDiscount.mutate()} loading={applyDiscount.isPending}>Aplicar desconto</Button>
      <Button onClick={() => register.mutate()} loading={register.isPending} disabled={splitsSum <= 0 || register.isPending || order.paymentStatus === 'PAID' || open_ <= 0 || (normalizedCoupon.length > 0 && (!couponQuote || couponQuoteLoading || !!couponQuoteError))}>Registrar pagamento</Button>
    </> : undefined}>
    {isLoading || !order ? <LoadingState /> : <div className="space-y-4 text-sm">
      {/* valor em aberto */}
      <div className="rounded-md border border-line bg-surface-muted p-3"><Row label="Total do pedido" value={formatCurrency(previewTotal)} /><Row label="Desconto do cupom" value={`- ${formatCurrency(order.couponDiscountAmount ?? 0)}`} />{order.couponCode && <Row label="Cupom aplicado" value={order.couponCode} />}{(couponQuote?.couponCode ?? order.couponCode) && <Row label="Cupom" value={couponQuote?.couponCode ?? order.couponCode ?? ""} />}<Row label="Pago" value={formatCurrency(paid)} /><div className="border-t border-line pt-1"><Row label="Valor em aberto" value={formatCurrency(open_)} bold /></div>{normalizedCoupon && couponQuoteLoading && <p className="text-xs text-ink-muted">Validando cupom…</p>}{normalizedCoupon && couponQuoteError && <p className="text-xs text-danger">{couponQuoteError instanceof Error ? couponQuoteError.message : "Cupom inválido"}</p>}</div>

      {/* produtos do pedido */}
      <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Produtos do pedido</p><ul className="space-y-1 rounded-md border border-line p-2">{order.items.map((i) => <li key={i.id} className="flex justify-between gap-2"><span>{i.quantity}× {i.name}</span><span>{formatCurrency(i.total)}</span></li>)}</ul></div>

      {/* Cupom ou desconto manual: não são acumulados. */}
      <div className="grid gap-2 sm:grid-cols-3">
        <Input label="Cupom de desconto" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Código" />
        <Select label="Desconto em" value={discountType} onChange={(e) => setDiscountType(e.target.value as 'VALUE' | 'PERCENT')} options={[{ value: 'PERCENT', label: 'Porcentagem (%)' }, { value: 'VALUE', label: 'Valor (R$)' }]} />
        <Input label={discountType === 'PERCENT' ? 'Desconto (%)' : 'Desconto (R$)'} type="number" min={0} step="0.01" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
      </div>

      {/* formas de pagamento (múltiplas) */}
      <div><p className="mb-1 text-xs font-semibold uppercase text-ink-muted">Forma de pagamento</p>
        <div className="space-y-2">
          {splits.map((s, i) => <div key={i} className="grid grid-cols-[1fr_110px_70px_auto] items-end gap-2">
            <Select label="Método" value={s.method} onChange={(e) => setSplit(i, { method: e.target.value })} options={METHODS} />
            <Input label="Valor" type="number" step="0.01" value={s.amount} onChange={(e) => setSplit(i, { amount: Number(e.target.value) })} />
            {s.method === 'CREDIT_CARD' ? <Input label="x" type="number" min={1} value={s.installments} onChange={(e) => setSplit(i, { installments: Number(e.target.value) })} /> : <span />}
            <Button size="sm" variant="outline" onClick={() => setSplits((arr) => arr.filter((_, idx) => idx !== i))} disabled={splits.length === 1}>–</Button>
          </div>)}
          <Button size="sm" variant="outline" onClick={() => setSplits((arr) => [...arr, { method: 'CASH', amount: Math.max(0, Math.round((open_ - splitsSum) * 100) / 100), installments: 1 }])}>+ Adicionar forma de pagamento</Button>
        </div>
        <p className="mt-1 text-xs text-ink-muted">Soma dos pagamentos: {formatCurrency(splitsSum)}</p>
      </div>
      {splits.some((s) => s.method === 'CASH' && s.amount > 0) && (
        <div className="grid gap-2 sm:grid-cols-2"><Input label="Recebido em dinheiro (para troco)" type="number" step="0.01" min={0} value={changeFor} onChange={(e) => setChangeFor(e.target.value)} placeholder="Opcional" /></div>
      )}
      <Badge tone={order.paymentStatus === 'PAID' ? 'success' : 'warning'}>{order.paymentStatus === 'PAID' ? 'Pago' : 'A cobrar'}</Badge>
      {order.paymentStatus === 'PAID' && <p className="text-xs text-emerald-700">Este pedido já possui pagamento registrado. Um novo registro está bloqueado.</p>}
    </div>}
  </Modal>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
