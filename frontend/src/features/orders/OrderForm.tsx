'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { OrderItemsList } from './components/OrderItemsList';
import type { OrderItemDraft } from './components/OrderItemEditor';
import { OrderSummary } from './components/OrderSummary';
import { CustomerSelector } from './components/CustomerSelector';

function lineTotal(it: OrderItemDraft): number {
  const price = Number(it.salePrice ?? 0);
  const gross = price * (it.quantity || 0);
  const d = it.discount || 0;
  const disc = it.discountType === 'PERCENT' ? (gross * d) / 100 : d;
  return Math.max(0, gross - Math.min(disc, gross));
}

export function OrderForm({ onSubmit, submitting, onCancel }: { onSubmit: (d: Record<string, unknown>) => void; submitting?: boolean; onCancel?: () => void }) {
  const [orderType, setOrderType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [customerId, setCustomerId] = useState('');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItemDraft[]>([{ productId: '', quantity: 1, discount: 0, discountType: 'VALUE' }]);

  const valid = items.filter((i) => i.productId);
  const subtotal = valid.reduce((a, i) => a + Number(i.salePrice ?? 0) * (i.quantity || 0), 0);
  const discountTotal = valid.reduce((a, i) => a + (Number(i.salePrice ?? 0) * (i.quantity || 0) - lineTotal(i)), 0);
  const total = valid.reduce((a, i) => a + lineTotal(i), 0) + deliveryFee; // preview; server recalculates

  const submit = () => onSubmit({
    customerId: customerId || undefined, orderType, deliveryFee, notes,
    items: valid.map((i) => ({ productId: i.productId, quantity: i.quantity, discount: i.discount, discountType: i.discountType })),
    status: 'PENDING',
  });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card title="Cliente e tipo"><div className="grid gap-3 sm:grid-cols-2"><CustomerSelector value={customerId} onChange={setCustomerId} /><Select label="Tipo" value={orderType} onChange={(e) => setOrderType(e.target.value as 'PICKUP' | 'DELIVERY')} options={[{ value: 'PICKUP', label: 'Retirada' }, { value: 'DELIVERY', label: 'Entrega' }]} /></div></Card>
        <Card title="Itens"><OrderItemsList items={items} onChange={setItems} /></Card>
        <Card title="Valores"><div className="grid gap-3 sm:grid-cols-2">
          <Input label="Taxa de entrega (R$)" type="number" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Number(e.target.value))} />
          <div className="sm:col-span-2"><Input label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div></Card>
      </div>
      <div className="space-y-4">
        <OrderSummary totals={{ subtotal, discountTotal, deliveryFee, total }} />
        <p className="text-xs text-ink-muted">Totais são uma prévia; o backend recalcula e valida.</p>
        <div className="flex gap-2">
          {onCancel && <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={submitting}>Cancelar</Button>}
          <Button type="button" className="flex-1" loading={submitting} disabled={!valid.length} onClick={submit}>Criar pedido</Button>
        </div>
      </div>
    </div>
  );
}
