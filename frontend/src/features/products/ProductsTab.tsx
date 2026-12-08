'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { RequirePermission } from '@/components/shared/RequirePermission';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { ProductModal } from './ProductModal';

interface Product {
  id: string;
  name: string;
  sku?: string;
  salePrice: string;
  totalCost?: string;
  active: boolean;
  available?: boolean;
  category?: { name: string };
}

export function ProductsTab() {
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['products'],
    queryFn: () =>
      api.get<{ data: Product[] } | Product[]>('/products?pageSize=100').then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const rows = data ?? [];
  return (
    <>
      <div className="mb-3 flex justify-end">
        <RequirePermission permission="products.create">
          <Link href="/products/new">
            <Button size="sm" icon={<Plus className="h-4 w-4" />}>
              Novo produto
            </Button>
          </Link>
        </RequirePermission>
      </div>
      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState />
      ) : rows.length === 0 ? (
        <EmptyState title="Nenhum produto cadastrado" />
      ) : (
        <DataTable
          rowKey={(p) => p.id}
          data={rows}
          onRowClick={(p) => setSelected(p.id)}
          columns={[
            { key: 'name', header: 'Produto' },
            { key: 'category', header: 'Categoria', render: (p) => p.category?.name ?? '—' },
            { key: 'sku', header: 'SKU', render: (p) => p.sku ?? '—' },
            { key: 'salePrice', header: 'Preço', render: (p) => formatCurrency(p.salePrice) },
            { key: 'totalCost', header: 'Custo', render: (p) => formatCurrency(p.totalCost ?? 0) },
            {
              key: 'active',
              header: 'Cardápio',
              render: (p) => (
                <div className="flex flex-wrap gap-1">
                  {p.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Oculto</Badge>}
                  {p.active && p.available === false && <Badge tone="warning">Indisponível</Badge>}
                </div>
              ),
            },
          ]}
        />
      )}
      <ProductModal productId={selected} open={!!selected} onClose={() => setSelected(null)} />
    </>
  );
}
