'use client';
import { ResourceList } from '@/components/shared/ResourceList';
import { formatNumber } from '@/lib/format';
interface Ingredient { id: string; name: string; baseUnit: string; averageCost: string; inventory?: { currentQuantity: string }; }
export default function IngredientsPage() {
  return <ResourceList<Ingredient> queryKey="ingredients" path="/ingredients" title="Insumos" description="Matéria-prima e unidades" emptyTitle="Nenhum insumo"
    columns={[{ key: 'name', header: 'Insumo' }, { key: 'baseUnit', header: 'Unidade' }, { key: 'averageCost', header: 'Custo médio', render: (i) => formatNumber(i.averageCost, 4) }, { key: 'stock', header: 'Estoque', render: (i) => `${formatNumber(i.inventory?.currentQuantity ?? 0)} ${i.baseUnit}` }]} />;
}
