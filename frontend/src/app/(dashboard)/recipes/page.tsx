'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
export default function RecipesPage() {
  return <PageContainer><PageHeader title="Receitas" description="Defina insumos, rendimento e custos por produto" />
    <Card><p className="text-sm text-ink-muted">Abra um produto para configurar sua receita (insumos, quantidades, perda, mão de obra, embalagem e custos indiretos). O custo é recalculado automaticamente pelo backend.</p></Card></PageContainer>;
}
