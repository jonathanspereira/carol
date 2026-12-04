'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { OrderItemsList } from './components/OrderItemsList';
import { CustomerSelector } from './components/CustomerSelector';
import { OrderSummary } from './components/OrderSummary';
import type { OrderItemDraft } from './components/OrderItemEditor';

export function OrderForm({ onSubmit, submitting }: { onSubmit: (data: Record<string, unknown>) => void; submitting?: boolean }) {
  const [customerId, setCustomerId] = useState('');
  const [orderType, setOrderType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItemDraft[]>([{ productId: '', quantity: 1, discount: 0 }]);

  // preview totals (server recalculates authoritatively)
  const preview = { subtotal: 0, discountTotal: orderDiscount, deliveryFee, total: orderDiscount ? -orderDiscount + deliveryFee : deliveryFee };

  const submit = () => onSubmit({
    customerId: customerId || undefined, orderType, deliveryFee, orderDiscount, notes,
    items: items.filter((i) => i.productId).map((i) => ({ productId: i.productId, quantity: i.quantity, discount: i.discount })),
    status: 'PENDING'
  });

  return <div className="grid gap-4 lg:grid-cols-3">
    <div className="space-y-4 lg:col-span-2">
      <Card title="Cliente e tipo"><div className="grid gap-3 sm:grid-cols-2"><CustomerSelector value={customerId} onChange={setCustomerId} />
        <Select label="Tipo" value={orderType} onChange={(e) => setOrderType(e.target.value as 'PICKUP' | 'DELIVERY')} options={[{ value: 'PICKUP', label: 'Retirada' }, { value: 'DELIVERY', label: 'Entrega' }]} /></div></Card>
      <Card title="Itens"><OrderItemsList items={items} onChange={setItems} /></Card>
      <Card title="Valores"><div className="grid gap-3 sm:grid-cols-2">
        <Input label="Taxa de entrega (R$)" type="number" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Number(e.target.value))} />
        <Input label="Desconto no pedido (R$)" type="number" step="0.01" value={orderDiscount} onChange={(e) => setOrderDiscount(Number(e.target.value))} />
        <div className="sm:col-span-2"><Input label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      </div></Card>
    </div>
    <div className="space-y-4"><OrderSummary totals={preview} /><Button type="button" className="w-full" loading={submitting} onClick={submit}>Criar pedido</Button></div>
  </div>;
}
