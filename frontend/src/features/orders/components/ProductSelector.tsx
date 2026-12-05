'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/cn';

export interface SelectableProduct { id: string; name: string; salePrice: string; sku?: string; }

function extractProducts(r: unknown): SelectableProduct[] {
  if (Array.isArray(r)) return r as SelectableProduct[];
  if (r && typeof r === 'object') {
    const o = r as Record<string, unknown>;
    if (Array.isArray(o.data)) return o.data as SelectableProduct[];
    if (Array.isArray(o.products)) return o.products as SelectableProduct[];
    const inner = o.data as Record<string, unknown> | undefined;
    if (inner && Array.isArray(inner.data)) return inner.data as SelectableProduct[];
  }
  return [];
}

/** Search products by NAME (backend also matches SKU/barcode) and pick one. */
export function ProductSelector({ value, product, onChange }: { value: string; product?: SelectableProduct; onChange: (p: SelectableProduct | null) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['product-search', query],
    enabled: open,
    queryFn: () => api.get<unknown>(`/products?pageSize=20&search=${encodeURIComponent(query)}`),
  });

  const products = extractProducts(data);
  const selected = product ?? null;

  if (selected && !open) {
    return (
      <div className="flex w-full items-center justify-between gap-2 rounded-md border border-line bg-white px-3 py-2 text-sm">
        <span className="truncate"><span className="font-medium">{selected.name}</span> <span className="text-ink-muted">· {formatCurrency(selected.salePrice)}</span></span>
        <button type="button" className="shrink-0 text-xs text-brand-600 hover:underline" onClick={() => { onChange(null); setQuery(''); setOpen(true); }}>trocar</button>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <label className="mb-1 block text-sm font-medium">Produto</label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
        <input value={query} onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} placeholder="Buscar produto por nome..." className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-ring" />
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-line bg-white shadow-pop">
            {isLoading && <li className="px-3 py-2 text-sm text-ink-muted">Buscando...</li>}
            {isError && <li className="px-3 py-2 text-sm text-danger">Erro ao buscar produtos. Verifique conexão/permissão.</li>}
            {!isLoading && !isError && products.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">Nenhum produto encontrado. Cadastre um produto em Produtos.</li>}
            {products.map((p) => (
              <li key={p.id}>
                <button type="button" className={cn('flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface-muted', value === p.id && 'bg-brand-50')} onClick={() => { onChange(p); setOpen(false); setQuery(''); }}>
                  <span className="truncate">{p.name}{p.sku ? <span className="text-ink-subtle"> · {p.sku}</span> : null}</span>
                  <span className="shrink-0 text-ink-muted">{formatCurrency(p.salePrice)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
