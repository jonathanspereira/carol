'use client';
import { OrderItemEditor, type OrderItemDraft } from './OrderItemEditor';
import { Button } from '@/components/ui/Button';

export function OrderItemsList({ items, onChange }: { items: OrderItemDraft[]; onChange: (i: OrderItemDraft[]) => void }) {
  return (
    <div className="space-y-2">
      {items.map((it, idx) => (
        <OrderItemEditor key={idx} item={it} onChange={(ni) => onChange(items.map((x, i) => (i === idx ? ni : x)))} onRemove={() => onChange(items.filter((_, i) => i !== idx))} />
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, { productId: '', quantity: 1, discount: 0, discountType: 'VALUE' }])}>+ Adicionar item</Button>
    </div>
  );
}
