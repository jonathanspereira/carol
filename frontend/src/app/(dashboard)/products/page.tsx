'use client';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { ProductsTab } from '@/features/products/ProductsTab';
import { CombosTab } from '@/features/products/CombosTab';
import { InsumosTab } from '@/features/products/InsumosTab';

// Products with TABS: Produto / Combos / Insumos (Combos & Insumos removed from sidebar)
export default function ProductsPage() {
  const [tab, setTab] = useState('produto');
  return <PageContainer>
    <PageHeader title="Produtos" description="Catálogo, combos e insumos" />
    <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'produto', label: 'Produto' }, { value: 'combos', label: 'Combos' }, { value: 'insumos', label: 'Insumos' }]} /></div>
    {tab === 'produto' ? <ProductsTab /> : tab === 'combos' ? <CombosTab /> : <InsumosTab />}
  </PageContainer>;
}
