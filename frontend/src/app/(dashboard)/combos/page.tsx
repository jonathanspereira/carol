'use client';
import { ResourceList } from '@/components/shared/ResourceList';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/format';
interface Combo { id: string; name: string; comboPrice?: string; active: boolean; items?: unknown[]; }
export default function CombosPage() {
  return <ResourceList<Combo> queryKey="combos" path="/combos" title="Combos" description="Combos e promoções" emptyTitle="Nenhum combo"
    columns={[{ key: 'name', header: 'Combo' }, { key: 'comboPrice', header: 'Preço', render: (c) => c.comboPrice ? formatCurrency(c.comboPrice) : '—' }, { key: 'items', header: 'Itens', render: (c) => c.items?.length ?? 0 }, { key: 'active', header: 'Status', render: (c) => c.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge> }]} />;
}
