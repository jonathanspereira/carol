'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { OrderItemsList } from './components/OrderItemsList';
import type { OrderItemDraft } from './components/OrderItemEditor';
import { OrderSummary } from './components/OrderSummary';
import { CustomerSelector } from './components/CustomerSelector';

type DiscountType = 'VALUE' | 'PERCENT';

const lineGross = (it: OrderItemDraft): number => { const firstPrice = Number(it.salePrice ?? 0); const unitPrice = it.halfAndHalf && it.secondFlavorSalePrice != null ? (firstPrice + Number(it.secondFlavorSalePrice)) / 2 : firstPrice; return unitPrice * (it.quantity || 0); };

export function OrderForm({ onSubmit, submitting, onCancel, createdAt, initialStatus = 'PENDING', showSacheOption = true, showHalfAndHalfOption = true }: { onSubmit: (d: Record<string, unknown>) => void; submitting?: boolean; onCancel?: () => void; createdAt?: string; initialStatus?: string; showSacheOption?: boolean; showHalfAndHalfOption?: boolean }) {
  const [customerId, setCustomerId] = useState('');
  const [orderType, setOrderType] = useState<'PICKUP' | 'DELIVERY'>('PICKUP');
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [condominium, setCondominium] = useState('');
  const [unit, setUnit] = useState('');
  const { data: storeSettings } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<{ deliveryAreasJson?: unknown }>('/settings') });
  const condominiums = Array.isArray(storeSettings?.deliveryAreasJson)
    ? storeSettings.deliveryAreasJson.map((area) => String((area as { name?: unknown }).name ?? '').trim()).filter(Boolean)
    : [];
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<OrderItemDraft[]>([{ productId: '', quantity: 1 }]);
  // order-LEVEL discount (not per item), separated from items
  const [orderDiscount, setOrderDiscount] = useState(0);
  const [orderDiscountType, setOrderDiscountType] = useState<DiscountType>('VALUE');
  const [couponCode, setCouponCode] = useState(''); // optional discount coupon
  const [error, setError] = useState<string | null>(null);

  const valid = items.filter((i) => i.productId || i.comboId);
  const subtotal = valid.reduce((a, i) => a + lineGross(i), 0);
  const discountAmount = orderDiscountType === 'PERCENT' ? (subtotal * (orderDiscount || 0)) / 100 : orderDiscount || 0;
  const discountTotal = Math.min(discountAmount, subtotal);
  const total = subtotal - discountTotal + deliveryFee; // preview; server recalculates authoritatively

  const summaryItems = valid.map((i) => ({ name: i.name ?? 'Produto', quantity: i.quantity, total: lineGross(i) }));

  const submit = () => {
    if (!customerId) { setError('Cliente é obrigatório.'); return; }
    if (!valid.length) { setError('Adicione ao menos um item.'); return; }
    if (valid.some((item) => item.halfAndHalf && (!item.secondFlavorProductId || item.secondFlavorProductId === item.productId))) { setError('Selecione um segundo sabor diferente para cada pizza meio a meio.'); return; }
    if (orderType === 'DELIVERY' && !condominium.trim()) { setError('Selecione ou informe o condomínio.'); return; }
    if (orderType === 'DELIVERY' && !unit.trim()) { setError('Informe a unidade (apartamento ou casa).'); return; }
    setError(null);
    onSubmit({
      customerId, orderType, deliveryFee, notes, calculatedTotal: total,
      ...(orderType === 'DELIVERY' ? { deliveryAddress: { street: 'Condomínio', neighborhood: condominium.trim(), number: unit.trim() } } : {}),
      orderDiscount, orderDiscountType,
      couponCode: couponCode.trim() || undefined,
      items: valid.map((i) => ({ ...(i.comboId ? { comboId: i.comboId } : { productId: i.productId }), quantity: i.quantity, ...(i.halfAndHalf ? { halfAndHalf: true, secondFlavorProductId: i.secondFlavorProductId } : {}), ...(showSacheOption ? { wantsSache: i.wantsSache !== false } : {}) })),
      status: initialStatus,
      ...(createdAt ? { createdAt } : {}),
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <Card title="Cliente e tipo"><div className="grid gap-3 sm:grid-cols-2">
          <CustomerSelector value={customerId} onChange={(id) => { setCustomerId(id); setError(null); }} />
          <Select label="Tipo" value={orderType} onChange={(e) => setOrderType(e.target.value as 'PICKUP' | 'DELIVERY')} options={[{ value: 'PICKUP', label: 'Retirada' }, { value: 'DELIVERY', label: 'Entrega' }]} />
        </div>
          {orderType === 'DELIVERY' && <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {condominiums.length > 0
              ? <Select label="Condomínio *" value={condominium} onChange={(e) => setCondominium(e.target.value)} options={[{ value: '', label: 'Selecione o condomínio' }, ...condominiums.map((name) => ({ value: name, label: name }))]} />
              : <Input label="Condomínio *" value={condominium} onChange={(e) => setCondominium(e.target.value)} placeholder="Nome do condomínio" />}
            <Input label="Unidade (apartamento ou casa) *" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Ex.: Bloco B, apto 204" />
          </div>}
        </Card>

        <Card title="Itens"><OrderItemsList items={items} onChange={setItems} showSacheOption={showSacheOption} showHalfAndHalfOption={showHalfAndHalfOption} /></Card>

        <Card title="Valores"><div className="grid gap-3 sm:grid-cols-2">
          <Input label="Taxa de entrega (R$)" type="number" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Number(e.target.value))} />
          <Input label="Cupom (opcional)" value={couponCode} onChange={(e) => setCouponCode(e.target.value)} />
          <div className="sm:col-span-2"><Input label="Observações" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div></Card>
      </div>

      <div className="space-y-4">
        {/* order-LEVEL discount, separated from items */}
        <Card title="Desconto no pedido"><div className="space-y-2">
          <Input label="Desconto" type="number" min={0} step="0.01" value={orderDiscount} onChange={(e) => setOrderDiscount(Number(e.target.value))} />
          <Select label="Desconto em" value={orderDiscountType} onChange={(e) => setOrderDiscountType(e.target.value as DiscountType)} options={[{ value: 'VALUE', label: 'Valor (R$)' }, { value: 'PERCENT', label: 'Porcentagem (%)' }]} />
        </div></Card>

        <OrderSummary totals={{ subtotal, discountTotal, deliveryFee, total }} items={summaryItems} />
        <p className="text-xs text-ink-muted">Prévia; o backend recalcula e valida os totais.</p>
        {error && <p className="text-xs text-danger" role="alert">{error}</p>}
        <div className="flex gap-2">
          {onCancel && <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={submitting}>Cancelar</Button>}
          <Button type="button" className="flex-1" loading={submitting} onClick={submit}>Criar pedido</Button>
        </div>
      </div>
    </div>
  );
}
