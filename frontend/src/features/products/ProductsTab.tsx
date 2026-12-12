'use client';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/components/ui/Toast';
import { useQuery } from '@tanstack/react-query';
import { Plus, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { RequirePermission } from '@/components/shared/RequirePermission';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { ProductModal } from './ProductModal';
import { ProductCreateModal } from './ProductCreateModal';

interface Product {
  id: string;
  name: string;
  salePrice: string;
  totalCost?: string;
  active: boolean;
  available?: boolean;
  category?: { name: string };
  sortOrder?: number;
}

export function ProductsTab() {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [selected, setSelected] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['products'],
    queryFn: () => api.get<{ data: Product[] } | Product[]>('/products?pageSize=100').then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const rows = data ?? [];
  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<{ fixedCostAllocationPercent?: number | string; taxRatePercent?: number | string }>('/settings'),
  });
  const fixedRate = Number(settings?.fixedCostAllocationPercent ?? 0) / 100;
  const taxRate = Number(settings?.taxRatePercent ?? 0) / 100;
  const reorder = useMutation({ mutationFn: (productIds: string[]) => api.patch('/products/reorder', { productIds }), onSuccess: () => { success('Ordem dos produtos salva'); qc.invalidateQueries({ queryKey: ['products'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível salvar a ordem') });
  const moveProduct = (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const next = [...rows];
    const from = next.findIndex((item) => item.id === draggedId);
    const to = next.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1); next.splice(to, 0, moved);
    reorder.mutate(next.map((item) => item.id)); setDraggedId(null);
  };
  return <>
    <div className="mb-3 flex justify-end">
      <RequirePermission permission="products.create">
        <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>Novo produto</Button>
      </RequirePermission>
    </div>
    {isLoading ? <LoadingState /> : isError ? <ErrorState /> : rows.length === 0 ? <EmptyState title="Nenhum produto cadastrado" /> : (
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="border-b border-line bg-surface-muted px-3 py-2 text-xs text-ink-muted">Arraste pelo ícone ⠿ para alterar a ordem dos produtos.</div>
        <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_90px_110px_130px] gap-1 border-b border-line bg-surface-subtle px-3 py-2 text-[11px] font-semibold uppercase text-ink-muted sm:grid"><span>Produto</span><span>Categoria</span><span>Venda</span><span>Custo</span><span>Lucro estimado</span><span>Status</span></div>
        {rows.map((p) => <div key={p.id} draggable={!reorder.isPending} onDragStart={() => setDraggedId(p.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => moveProduct(p.id)} onDragEnd={() => setDraggedId(null)} className={`flex cursor-grab items-center gap-3 border-b border-line px-3 py-3 last:border-b-0 hover:bg-surface-muted ${draggedId === p.id ? 'opacity-40' : ''}`}>
          <button type="button" aria-label={`Arrastar para reordenar ${p.name}`} className="cursor-grab text-ink-muted"><GripVertical className="h-5 w-5" /></button>
          <button type="button" onClick={() => setSelected(p.id)} className="grid min-w-0 flex-1 gap-1 text-left sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_90px_110px_130px] sm:items-center">
            <span className="truncate text-sm font-medium">{p.name}</span><span className="text-xs text-ink-muted">{p.category?.name ?? 'Sem categoria'}</span><span className="text-sm">{formatCurrency(p.salePrice)}</span><span className="text-sm text-ink-muted">{formatCurrency(p.totalCost ?? 0)}</span>
            <span className={`text-sm font-medium ${Number(p.salePrice) - Number(p.totalCost ?? 0) - Number(p.salePrice) * fixedRate - Number(p.salePrice) * taxRate >= 0 ? 'text-emerald-700' : 'text-danger'}`}>{formatCurrency(Number(p.salePrice) - Number(p.totalCost ?? 0) - Number(p.salePrice) * fixedRate - Number(p.salePrice) * taxRate)}</span>
            <span className="flex flex-wrap gap-1">{p.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Oculto</Badge>}{p.active && p.available === false && <Badge tone="warning">Indisponível</Badge>}</span>
          </button>
        </div>)}
      </div>
    )}
    <ProductCreateModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={setSelected} />
    <ProductModal productId={selected} open={!!selected} onClose={() => setSelected(null)} />
  </>;
}
