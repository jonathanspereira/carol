'use client';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { ProductSelector, type SelectableProduct } from './ProductSelector';

export type DiscountType = 'VALUE' | 'PERCENT';
export interface OrderItemDraft {
  productId: string;
  name?: string;
  salePrice?: string;
  quantity: number;
  discount: number;
  discountType: DiscountType;
}

export function OrderItemEditor({ item, onChange, onRemove }: { item: OrderItemDraft; onChange: (i: OrderItemDraft) => void; onRemove: () => void }) {
  const product: SelectableProduct | undefined = item.productId ? { id: item.productId, name: item.name ?? '', salePrice: item.salePrice ?? '0' } : undefined;
  return (
    <div className="space-y-2 rounded-md border border-line p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1"><ProductSelector value={item.productId} product={product} onChange={(p) => onChange({ ...item, productId: p?.id ?? '', name: p?.name, salePrice: p?.salePrice })} /></div>
        <Button type="button" variant="outline" size="sm" onClick={onRemove}>Remover</Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Input label="Qtd" type="number" min={1} value={item.quantity} onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })} />
        <Input label="Desconto" type="number" min={0} step="0.01" value={item.discount} onChange={(e) => onChange({ ...item, discount: Number(e.target.value) })} />
        <Select label="Desconto em" value={item.discountType} onChange={(e) => onChange({ ...item, discountType: e.target.value as DiscountType })}
          options={[{ value: 'VALUE', label: 'Valor (R$)' }, { value: 'PERCENT', label: 'Porcentagem (%)' }]} />
        <div className="flex items-end text-xs text-ink-muted">{item.discountType === 'PERCENT' ? `${item.discount || 0}%` : `R$ ${(item.discount || 0).toFixed(2)}`}</div>
      </div>
    </div>
  );
}
