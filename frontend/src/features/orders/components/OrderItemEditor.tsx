'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';

interface SelectableProduct { id: string; name: string; salePrice: string; sku?: string; }
interface SelectableCombo { id: string; name: string; comboPrice?: string | null; discountPercent?: string | number; active: boolean; items?: Array<{ quantity: string | number; optional?: boolean; product: { salePrice: string | number } }>; }
export interface OrderItemDraft { productId: string; comboId?: string; name?: string; salePrice?: string; quantity: number; wantsSache?: boolean; }

function getComboPrice(combo: SelectableCombo): string {
  if (combo.comboPrice != null) return String(combo.comboPrice);
  const individualTotal = (combo.items ?? []).filter((item) => !item.optional).reduce((sum, item) => sum + Number(item.product?.salePrice ?? 0) * Number(item.quantity ?? 0), 0);
  const discounted = individualTotal * (1 - Number(combo.discountPercent ?? 0) / 100);
  return (Math.round((discounted + Number.EPSILON) * 100) / 100).toFixed(2);
}

function extractProducts(response: unknown): SelectableProduct[] {
  if (Array.isArray(response)) return response as SelectableProduct[];
  if (response && typeof response === 'object') {
    const value = response as Record<string, unknown>;
    if (Array.isArray(value.data)) return value.data as SelectableProduct[];
    if (Array.isArray(value.products)) return value.products as SelectableProduct[];
    if (value.data && typeof value.data === 'object' && Array.isArray((value.data as Record<string, unknown>).data)) {
      return (value.data as { data: SelectableProduct[] }).data;
    }
  }
  return [];
}

export function OrderItemEditor({ item, onChange, onRemove, showSacheOption = false }: { item: OrderItemDraft; onChange: (i: OrderItemDraft) => void; onRemove: () => void; showSacheOption?: boolean }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const { data: productResponse, isLoading: productsLoading, isError: productsError } = useQuery({
    queryKey: ['retroactive-order-product-search', search],
    queryFn: () => api.get<unknown>(`/products?pageSize=20&search=${encodeURIComponent(search)}`),
    enabled: open,
  });
  const { data: combos = [], isLoading: combosLoading } = useQuery({
    queryKey: ['retroactive-order-combos'],
    queryFn: async () => {
      const response = await api.get<SelectableCombo[] | { data: SelectableCombo[] }>('/combos');
      const list = Array.isArray(response) ? response : response.data;
      return list.filter((combo) => combo.active);
    },
  });

  const products = extractProducts(productResponse);
  const normalizedSearch = search.trim().toLocaleLowerCase('pt-BR');
  const matchingCombos = combos.filter((combo) => !normalizedSearch || combo.name.toLocaleLowerCase('pt-BR').includes(normalizedSearch));
  const selectedName = item.name;
  const hasSelection = Boolean(item.productId || item.comboId);

  return (
    <div className={`grid ${showSacheOption ? "grid-cols-[minmax(0,1fr)_90px_130px_auto]" : "grid-cols-[1fr_90px_auto]"} items-end gap-2 rounded-md border border-line p-3`}>
      <div className="min-w-0 space-y-1">
        <label className="block text-sm font-medium">Produto ou combo</label>
        {hasSelection && !open ? (
          <div className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-line bg-white px-3 text-sm">
            <span className="truncate"><span className="font-medium">{selectedName}</span><span className="text-ink-muted"> · {item.comboId ? 'Combo' : formatCurrency(item.salePrice ?? '0')}</span></span>
            <button type="button" className="shrink-0 text-xs text-brand-600 hover:underline" onClick={() => { onChange({ productId: '', comboId: undefined, name: undefined, salePrice: undefined, quantity: item.quantity }); setSearch(''); setOpen(true); }}>trocar</button>
          </div>
        ) : (
          <div className="relative w-full">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
              <input value={search} onFocus={() => setOpen(true)} onChange={(e) => { setSearch(e.target.value); setOpen(true); }} placeholder="Buscar produto ou combo por nome..." className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-ring" />
            </div>
            {open && <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-line bg-white shadow-pop">
                {(productsLoading || combosLoading) && <li className="px-3 py-2 text-sm text-ink-muted">Buscando produtos e combos...</li>}
                {productsError && <li className="px-3 py-2 text-sm text-danger">Erro ao buscar produtos.</li>}
                {!productsLoading && products.map((product) => (
                  <li key={`product-${product.id}`}>
                    <button type="button" className={cn('flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface-muted')} onClick={() => { onChange({ ...item, productId: product.id, comboId: undefined, name: product.name, salePrice: product.salePrice }); setOpen(false); setSearch(''); }}>
                      <span className="min-w-0 truncate">{product.name}{product.sku ? <span className="text-ink-subtle"> · {product.sku}</span> : null}<span className="ml-2 text-xs text-ink-subtle">Produto</span></span>
                      <span className="shrink-0 text-ink-muted">{formatCurrency(product.salePrice)}</span>
                    </button>
                  </li>
                ))}
                {!combosLoading && matchingCombos.map((combo) => (
                  <li key={`combo-${combo.id}`}>
                    <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface-muted" onClick={() => { onChange({ ...item, productId: '', comboId: combo.id, name: combo.name, salePrice: getComboPrice(combo) }); setOpen(false); setSearch(''); }}>
                      <span className="min-w-0 truncate">{combo.name}<span className="ml-2 text-xs text-ink-subtle">Combo</span></span>
                      <span className="shrink-0 text-ink-muted">{formatCurrency(getComboPrice(combo))}</span>
                    </button>
                  </li>
                ))}
                {!productsLoading && !combosLoading && products.length === 0 && matchingCombos.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">Nenhum produto ou combo encontrado.</li>}
              </ul>
            </>}
          </div>
        )}
      </div>
      <Input label="Qtd" type="number" min={1} value={item.quantity} onChange={(e) => onChange({ ...item, quantity: Number(e.target.value) })} />
      {showSacheOption && <div className="space-y-1"><label className="block text-sm font-medium">Sachê</label><select aria-label="Sachê" value={item.wantsSache === false ? "NO" : "YES"} onChange={(e) => onChange({ ...item, wantsSache: e.target.value === "YES" })} className="h-10 w-full rounded-md border border-line bg-white px-2 text-sm"><option value="YES">Com sachê</option><option value="NO">Sem sachê</option></select></div>}
      <Button type="button" variant="outline" size="sm" onClick={onRemove}>Remover</Button>
    </div>
  );
}
