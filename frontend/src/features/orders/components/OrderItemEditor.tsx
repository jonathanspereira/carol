'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { ProductSelector, type SelectableProduct } from './ProductSelector';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface SelectableCombo { id: string; name: string; comboPrice?: string | null; discountPercent?: string | number; active: boolean; }
export interface OrderItemDraft { productId: string; comboId?: string; name?: string; salePrice?: string; quantity: number; }

export function OrderItemEditor({ item, onChange, onRemove }: { item: OrderItemDraft; onChange: (i: OrderItemDraft) => void; onRemove: () => void }) {
  const [kind, setKind] = useState<'PRODUCT' | 'COMBO'>(item.comboId ? 'COMBO' : 'PRODUCT');
  const [comboSearch, setComboSearch] = useState('');
  const { data: combos = [], isLoading } = useQuery({
    queryKey: ['retroactive-order-combos'],
    queryFn: async () => {
      const response = await api.get<SelectableCombo[] | { data: SelectableCombo[] }>('/combos');
      return (Array.isArray(response) ? response : response.data).filter((combo) => combo.active);
    },
    enabled: kind === 'COMBO',
  });
  const product: SelectableProduct | undefined = item.productId ? { id: item.productId, name: item.name ?? '', salePrice: item.salePrice ?? '0' } : undefined;
  const selectedCombo = combos.find((combo) => combo.id === item.comboId);
  const comboOptions = combos.filter((combo) => combo.name.toLowerCase().includes(comboSearch.toLowerCase())).map((combo) => ({
    value: combo.id,
    label: `${combo.name} · ${combo.comboPrice ? formatCurrency(combo.comboPrice) : `${combo.discountPercent ?? 0}% de desconto`}`,
  }));
  return (
    <div className="grid grid-cols-[1fr_90px_auto] items-end gap-2 rounded-md border border-line p-3">
      <div className="min-w-0 space-y-2">
        <Select label="Tipo de item" value={kind} onChange={(e) => { const nextKind = e.target.value as 'PRODUCT' | 'COMBO'; setKind(nextKind); onChange({ productId: '', comboId: undefined, name: undefined, salePrice: undefined, quantity: item.quantity }); }} options={[{ value: 'PRODUCT', label: 'Produto' }, { value: 'COMBO', label: 'Combo' }]} />
        {kind === 'PRODUCT' ? <ProductSelector value={item.productId} product={product} onChange={(p) => onChange({ ...item, productId: p?.id ?? '', comboId: undefined, name: p?.name, salePrice: p?.salePrice })} /> : (
          <div className="space-y-1">
            <label className="block text-sm font-medium">Buscar combo</label>
            <Input value={comboSearch} onChange={(e) => setComboSearch(e.target.value)} placeholder="Digite o nome do combo..." />
            <Select label="Combo" value={item.comboId ?? ''} onChange={(e) => { const combo = combos.find((c) => c.id === e.target.value); onChange({ ...item, productId: '', comboId: combo?.id, name: combo?.name, salePrice: combo?.comboPrice ?? '0' }); }} options={[{ value: '', label: isLoading ? 'Carregando combos...' : 'Selecione um combo' }, ...comboOptions]} />
            {selectedCombo && <p className="text-xs text-ink-muted">O preço final será calculado pelo CAROL conforme a configuração do combo.</p>}
            {!isLoading && combos.length === 0 && <p className="text-xs text-ink-muted">Nenhum combo ativo cadastrado.</p>}
          </div>
        )}
      </div>
      <Input label="Qtd" type="number" min={1} value={item.quantity} onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })} />
      <Button type="button" variant="outline" size="sm" onClick={onRemove}>Remover</Button>
    </div>
  );
}
