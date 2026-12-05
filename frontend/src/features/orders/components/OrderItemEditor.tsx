'use client';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ProductSelector, type SelectableProduct } from './ProductSelector';

export interface OrderItemDraft { productId: string; name?: string; salePrice?: string; quantity: number; }

/** One order line: product (search by name) + quantity. Discount lives at ORDER level, not per item. */
export function OrderItemEditor({ item, onChange, onRemove }: { item: OrderItemDraft; onChange: (i: OrderItemDraft) => void; onRemove: () => void }) {
  const product: SelectableProduct | undefined = item.productId ? { id: item.productId, name: item.name ?? '', salePrice: item.salePrice ?? '0' } : undefined;
  return (
    <div className="grid grid-cols-[1fr_90px_auto] items-end gap-2 rounded-md border border-line p-3">
      <ProductSelector value={item.productId} product={product} onChange={(p) => onChange({ ...item, productId: p?.id ?? '', name: p?.name, salePrice: p?.salePrice })} />
      <Input label="Qtd" type="number" min={1} value={item.quantity} onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })} />
      <Button type="button" variant="outline" size="sm" onClick={onRemove}>Remover</Button>
    </div>
  );
}
