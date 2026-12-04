'use client';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ProductSelector } from './ProductSelector';
export interface OrderItemDraft { productId: string; quantity: number; discount: number; name?: string; }
export function OrderItemEditor({ item, onChange, onRemove }: { item: OrderItemDraft; onChange: (i: OrderItemDraft) => void; onRemove: () => void }) {
  return <div className="grid items-end gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_100px_100px_auto]">
    <ProductSelector value={item.productId} onChange={(id) => onChange({ ...item, productId: id })} />
    <Input label="Qtd" type="number" min={1} value={item.quantity} onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })} />
    <Input label="Desconto" type="number" min={0} step="0.01" value={item.discount} onChange={(e) => onChange({ ...item, discount: Number(e.target.value) })} />
    <Button type="button" variant="outline" size="sm" onClick={onRemove}>Remover</Button>
  </div>;
}
