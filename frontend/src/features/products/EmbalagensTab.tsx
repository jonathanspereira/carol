'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface Category { id: string; name: string; active: boolean; type: string; }
interface Ingredient { id: string; name: string; baseUnit: string; purchaseUnit?: string | null; conversionFactor?: number | string; averageCost: number | string; categoryId?: string | null; category?: { name: string } | null; }

export function EmbalagensTab() {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [name, setName] = useState('');
  const [baseUnit, setBaseUnit] = useState('un');
  const [purchaseUnit, setPurchaseUnit] = useState('un');
  const [conversionFactor, setConversionFactor] = useState('1');
  const [search, setSearch] = useState('');
  const { data: categories = [], isLoading: categoriesLoading, isError: categoriesError } = useQuery({
    queryKey: ['categories', 'INGREDIENT'],
    queryFn: () => api.get<Category[]>('/categories?type=INGREDIENT'),
  });
  const { data: ingredients = [], isLoading, isError } = useQuery({
    queryKey: ['ingredients'],
    queryFn: () => api.get<Ingredient[]>('/ingredients'),
  });
  const packagingCategory = categories.find((category) => category.name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR') === 'embalagens e descartaveis');
  const packagingItems = useMemo(() => ingredients.filter((item) => item.categoryId === packagingCategory?.id).filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'))), [ingredients, packagingCategory, search]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['ingredients'] }); qc.invalidateQueries({ queryKey: ['products'] }); qc.invalidateQueries({ queryKey: ['recipe'] }); };
  const createCategory = useMutation({
    mutationFn: () => api.post('/categories', { name: 'Embalagens e Descartáveis', type: 'INGREDIENT', active: true }),
    onSuccess: () => { success('Categoria de embalagens criada'); qc.invalidateQueries({ queryKey: ['categories'] }); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível criar a categoria'),
  });
  const createPackaging = useMutation({
    mutationFn: async () => {
      if (!packagingCategory) throw new Error('Crie primeiro a categoria de embalagens.');
      return api.post('/ingredients', { name: name.trim(), baseUnit: baseUnit.trim(), purchaseUnit: purchaseUnit.trim() || baseUnit.trim(), conversionFactor: Number(conversionFactor), categoryId: packagingCategory.id });
    },
    onSuccess: () => { success('Embalagem cadastrada'); setName(''); refresh(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível cadastrar a embalagem'),
  });
  const assign = useMutation({
    mutationFn: ({ id, categoryId }: { id: string; categoryId: string | null }) => api.patch(`/ingredients/${id}`, { categoryId }),
    onSuccess: () => { success('Vínculo da embalagem atualizado'); refresh(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível atualizar o vínculo'),
  });

  if (categoriesLoading || isLoading) return <LoadingState />;
  if (categoriesError || isError) return <ErrorState />;
  return <div className="space-y-4">
    <Card title="Cadastro de embalagens">
      <p className="mb-3 text-sm text-ink-muted">Cadastre caixas, sacolas, potes e outros materiais usados para embalar os produtos. O custo médio será usado na precificação.</p>
      {!packagingCategory ? <div className="space-y-2"><p className="text-sm text-amber-700">A categoria “Embalagens e Descartáveis” ainda não existe entre as categorias de insumos.</p><Button size="sm" loading={createCategory.isPending} onClick={() => createCategory.mutate()}>Criar categoria de embalagens</Button></div> : <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nome da embalagem" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Caixa para pizza 35 cm" />
        <div className="grid grid-cols-2 gap-2"><Input label="Unidade base" value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)} /><Input label="Unidade de compra" value={purchaseUnit} onChange={(e) => setPurchaseUnit(e.target.value)} /></div>
        <Input label="Conversão para unidade base" type="number" min="0.000001" step="0.001" value={conversionFactor} onChange={(e) => setConversionFactor(e.target.value)} />
        <div className="flex items-end"><Button size="sm" loading={createPackaging.isPending} disabled={!name.trim() || !baseUnit.trim() || Number(conversionFactor) <= 0} onClick={() => createPackaging.mutate()} icon={<Plus className="h-4 w-4" />}>Adicionar embalagem</Button></div>
      </div>}
    </Card>
    <Card title="Embalagens cadastradas">
      <Input label="Buscar embalagem" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Digite o nome..." />
      {!packagingCategory ? <EmptyState title="Categoria ainda não criada" description="Crie a categoria acima para organizar os materiais de embalagem." /> : packagingItems.length === 0 ? <EmptyState title="Nenhuma embalagem cadastrada" description="Cadastre uma embalagem ou mova um insumo existente para esta categoria." /> : <div className="mt-3 divide-y divide-line">{packagingItems.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="flex min-w-0 items-center gap-2"><Package className="h-5 w-5 shrink-0 text-ink-muted" /><div><p className="text-sm font-medium">{item.name}</p><p className="text-xs text-ink-muted">Custo médio: {formatCurrency(item.averageCost)} / {item.baseUnit}</p></div></div><span className="text-xs text-ink-muted">{item.baseUnit}</span></div>)}</div>}
    </Card>
    <Card title="Adicionar insumo existente à categoria de embalagens">
      <p className="mb-3 text-xs text-ink-muted">Use esta opção para mover a Caixa para pizza 35 cm ou outro insumo já cadastrado para a lista de embalagens.</p>
      <div className="space-y-2">{ingredients.filter((item) => item.categoryId !== packagingCategory?.id).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2"><div><p className="text-sm">{item.name}</p><p className="text-xs text-ink-muted">{item.category?.name ?? 'Sem categoria'} · {formatCurrency(item.averageCost)} / {item.baseUnit}</p></div><Button size="sm" variant="outline" disabled={!packagingCategory || assign.isPending} onClick={() => assign.mutate({ id: item.id, categoryId: packagingCategory!.id })}>Adicionar às embalagens</Button></div>)}</div>
    </Card>
  </div>;
}
