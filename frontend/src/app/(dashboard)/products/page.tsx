'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingState } from '@/components/ui/States';
import { ProductsTab } from '@/features/products/ProductsTab';
import { CombosTab } from '@/features/products/CombosTab';
import { InsumosTab } from '@/features/products/InsumosTab';
import { EmbalagensTab } from '@/features/products/EmbalagensTab';
import { CategoriesTab } from '@/features/products/CategoriesTab';

const validTabs = ['produto', 'combos', 'insumos', 'embalagens', 'categorias'] as const;
type ProductTab = typeof validTabs[number];

function ProductsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [tab, setTab] = useState<ProductTab>('produto');

  useEffect(() => {
    if (requestedTab && validTabs.includes(requestedTab as ProductTab)) setTab(requestedTab as ProductTab);
  }, [requestedTab]);

  const changeTab = (next: string) => {
    if (!validTabs.includes(next as ProductTab)) return;
    setTab(next as ProductTab);
    router.replace(`/products?tab=${next}`, { scroll: false });
  };

  return <PageContainer>
    <PageHeader title="Produtos" description="Gerencie produtos, combos, insumos e categorias em um só lugar." />
    <div className="mb-4"><Tabs value={tab} onChange={changeTab} tabs={[
      { value: 'produto', label: 'Produto' },
      { value: 'combos', label: 'Combos' },
      { value: 'insumos', label: 'Insumos' },
      { value: 'embalagens', label: 'Embalagens' },
      { value: 'categorias', label: 'Categorias' },
    ]} /></div>
    {tab === 'produto' ? <ProductsTab /> : tab === 'combos' ? <CombosTab /> : tab === 'insumos' ? <InsumosTab /> : tab === 'embalagens' ? <EmbalagensTab /> : <CategoriesTab />}
  </PageContainer>;
}

export default function ProductsPage() {
  return <Suspense fallback={<LoadingState label="Carregando produtos..." />}><ProductsPageContent /></Suspense>;
}
