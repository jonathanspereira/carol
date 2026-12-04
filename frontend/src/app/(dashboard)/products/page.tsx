'use client';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ResourceList } from '@/components/shared/ResourceList';
import { RequirePermission } from '@/components/shared/RequirePermission';
import { formatCurrency } from '@/lib/format';

interface Product { id: string; name: string; sku?: string; salePrice: string; totalCost?: string; active: boolean; category?: { name: string }; }

export default function ProductsPage() {
  return <ResourceList<Product> queryKey="products" path="/products" title="Produtos" description="Catálogo de produtos" searchPlaceholder="Buscar produto, SKU, código de barras..."
    emptyTitle="Nenhum produto cadastrado"
    action={<RequirePermission permission="products.create"><Link href="/products/new"><Button size="sm" icon={<Plus className="h-4 w-4" />}>Novo produto</Button></Link></RequirePermission>}
    columns={[
      { key: 'name', header: 'Produto' },
      { key: 'category', header: 'Categoria', render: (p) => p.category?.name ?? '—' },
      { key: 'sku', header: 'SKU', render: (p) => p.sku ?? '—' },
      { key: 'salePrice', header: 'Preço', render: (p) => formatCurrency(p.salePrice) },
      { key: 'totalCost', header: 'Custo', render: (p) => formatCurrency(p.totalCost ?? 0) },
      { key: 'active', header: 'Status', render: (p) => p.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge> }
    ]} />;
}
