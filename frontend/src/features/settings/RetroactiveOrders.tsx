'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { OrderForm } from '@/features/orders/OrderForm';

function localDateTimeValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function RetroactiveOrders() {
  const [occurredAt, setOccurredAt] = useState(localDateTimeValue);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PARTIAL' | 'PENDING'>('PAID');
  const [method, setMethod] = useState('PIX');
  const [partialAmount, setPartialAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { success, error } = useToast();
  const router = useRouter();

  const submit = async (data: Record<string, unknown>) => {
    const { calculatedTotal, ...orderData } = data;
    const expectedTotal = Number(calculatedTotal ?? 0);
    const enteredPayment = paymentStatus === 'PARTIAL' ? Number(partialAmount.replace(',', '.')) : expectedTotal;
    if (paymentStatus !== 'PENDING' && (!Number.isFinite(enteredPayment) || enteredPayment <= 0 || (paymentStatus === 'PARTIAL' && expectedTotal > 0 && enteredPayment >= expectedTotal))) {
      error('Informe um valor parcial maior que zero e menor que o total do pedido.'); return;
    }
    if (!occurredAt) { error('Informe a data e o horário do pedido.'); return; }
    const orderDate = new Date(occurredAt);
    if (!Number.isFinite(orderDate.getTime()) || orderDate.getTime() > Date.now()) { error('A data do pedido deve ser válida e não pode estar no futuro.'); return; }
    setSubmitting(true);
    try {
      const order = await api.post<{ id: string; total: string }>('/orders', { ...orderData, createdAt: orderDate.toISOString(), status: 'COMPLETED' });
      if (paymentStatus !== 'PENDING') {
        const paymentAmount = paymentStatus === 'PARTIAL' ? enteredPayment : Number(order.total);
        if (paymentStatus === 'PARTIAL' && paymentAmount >= Number(order.total)) throw new Error('O valor parcial deve ser menor que o total recalculado do pedido. O pedido foi criado, mas o pagamento não foi lançado.');
        await api.post('/payments', { orderId: order.id, method, amount: paymentAmount, confirmed: true, reference: paymentStatus === 'PARTIAL' ? 'RETROACTIVE_PARTIAL_PAYMENT' : 'RETROACTIVE_ORDER', occurredAt: orderDate.toISOString() });
      }
      success('Pedido retroativo registrado.');
      router.push('/orders');
    } catch (e) {
      error(e instanceof Error ? e.message : 'Não foi possível registrar o pedido retroativo.');
    } finally { setSubmitting(false); }
  };

  const formCreatedAt = Number.isFinite(new Date(occurredAt).getTime()) ? new Date(occurredAt).toISOString() : undefined;

  return <div className="space-y-4">
    <Card title="Lançar pedido retroativo">
      <p className="mb-3 text-sm text-ink-muted">Registre uma venda que aconteceu anteriormente. O pedido ficará concluído e a data informada será usada no histórico e nos relatórios. Se marcar como pago, a receita será registrada na data original, sem movimentar o caixa atual.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Data e horário do pedido *" type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} />
        <Select label="Situação do pagamento" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as 'PAID' | 'PARTIAL' | 'PENDING')} options={[{ value: 'PAID', label: 'Pago integralmente' }, { value: 'PARTIAL', label: 'Pagamento parcial' }, { value: 'PENDING', label: 'Ainda não foi pago' }]} />
        {paymentStatus === 'PARTIAL' && <Input label="Valor pago (R$) *" type="number" min="0.01" step="0.01" value={partialAmount} onChange={(e) => setPartialAmount(e.target.value)} placeholder="Ex.: 20,00" />}\n        {paymentStatus !== 'PENDING' && <Select label="Forma de pagamento" value={method} onChange={(e) => setMethod(e.target.value)} options={[{ value: 'PIX', label: 'PIX' }, { value: 'CASH', label: 'Dinheiro' }, { value: 'DEBIT_CARD', label: 'Débito' }, { value: 'CREDIT_CARD', label: 'Crédito' }]} />}
      </div>
    </Card>
    <OrderForm onSubmit={submit} submitting={submitting} initialStatus="COMPLETED" createdAt={formCreatedAt} showSacheOption showHalfAndHalfOption />
  </div>;
}
