'use client';
import { OrderItemEditor, type OrderItemDraft } from './OrderItemEditor';
import { Button } from '@/components/ui/Button';

export function OrderItemsList({ items, onChange, showSacheOption = false, showHalfAndHalfOption = false }: { items: OrderItemDraft[]; onChange: (i: OrderItemDraft[]) => void; showSacheOption?: boolean; showHalfAndHalfOption?: boolean }) {
  return (
    <div className="space-y-2">
      {items.map((it, idx) => (
        <OrderItemEditor key={idx} showSacheOption={showSacheOption} showHalfAndHalfOption={showHalfAndHalfOption} item={it} onChange={(ni) => onChange(items.map((x, i) => (i === idx ? ni : x)))} onRemove={() => onChange(items.filter((_, i) => i !== idx))} />
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, { productId: '', quantity: 1 }])}>+ Adicionar item</Button>
    </div>
  );
}
