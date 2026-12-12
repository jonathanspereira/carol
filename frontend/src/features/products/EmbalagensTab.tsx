'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, ShoppingBag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatNumber } from '@/lib/format';

const formatUnitCost = (value: string | number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(Number(value) || 0);

interface Ingredient {
  id: string;
  name: string;
  baseUnit: string;
  purchaseUnit?: string | null;
  conversionFactor?: string | number;
  averageCost: string;
  categoryId?: string | null;
  category?: { name: string } | null;
  inventory?: { currentQuantity: string; minQuantity?: string };
}

export function EmbalagensTab() {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [mode, setMode] = useState<'create' | 'purchase' | 'edit' | null>(null);
  const [selected, setSelected] = useState<Ingredient | null>(null);
  const [name, setName] = useState('');
  const [baseUnit, setBaseUnit] = useState('un');
  const [purchaseUnit, setPurchaseUnit] = useState('un');
  const [conversionFactor, setConversionFactor] = useState('1');
  const [quantity, setQuantity] = useState('');
  const [purchaseTotal, setPurchaseTotal] = useState('');
  const [supplier, setSupplier] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [searchName, setSearchName] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [editBaseUnit, setEditBaseUnit] = useState('');
  const [editPurchaseUnit, setEditPurchaseUnit] = useState('');
  const [editConversionFactor, setEditConversionFactor] = useState('1');
  const { data: categories = [] } = useQuery({ queryKey: ['categories', 'INGREDIENT'], queryFn: () => api.get<{id:string;name:string;active:boolean;type?:string}[]>('/categories?type=INGREDIENT') });
  const normalizeCategory = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
  const packagingCategory = categories.find((category) => normalizeCategory(category.name).includes('embalagen'));
  useEffect(() => { if (packagingCategory && !categoryId) setCategoryId(packagingCategory.id); }, [packagingCategory, categoryId]);

  const { data = [], isLoading, isError } = useQuery({
    queryKey: ['ingredients'],
    queryFn: () => api.get<Ingredient[]>('/ingredients'),
  });

  const selectedIngredient = selected ? data.find((item) => item.id === selected.id) ?? selected : null;
  const packagingData = data.filter((item) => item.categoryId === packagingCategory?.id || normalizeCategory(item.category?.name ?? '').includes('embalagen'));
  const purchaseIngredients = packagingData.filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(purchaseSearch.trim().toLocaleLowerCase('pt-BR')));
  const filteredIngredients = packagingData.filter((item) => {
    const matchesName = item.name.toLocaleLowerCase('pt-BR').includes(searchName.trim().toLocaleLowerCase('pt-BR'));
    const matchesCategory = !categoryFilter || item.categoryId === categoryFilter;
    return matchesName && matchesCategory;
  });

  const reset = () => {
    setMode(null); setSelected(null); setName(''); setBaseUnit('un'); setPurchaseUnit('un');
    setConversionFactor('1'); setQuantity(''); setPurchaseTotal(''); setSupplier(''); setCategoryId(''); setPurchaseSearch('');
  };
  const createIngredient = useMutation({
    mutationFn: () => api.post('/ingredients', { name: name.trim(), baseUnit, purchaseUnit, conversionFactor: Number(conversionFactor) || 1, categoryId: packagingCategory?.id || categoryId || null }),
    onSuccess: () => { success('Embalagem cadastrada'); qc.invalidateQueries({ queryKey: ['ingredients'] }); reset(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível cadastrar o embalagem'),
  });
  const updateCategory = useMutation({ mutationFn: ({id, categoryId}: {id:string; categoryId:string}) => api.patch(`/ingredients/${id}`, { categoryId: categoryId || null }), onSuccess: () => { success('Categoria do insumo atualizada'); qc.invalidateQueries({ queryKey: ['ingredients'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao atualizar categoria') });
  const updateMeasurement = useMutation({
    mutationFn: () => selected ? api.patch(`/ingredients/${selected.id}`, { baseUnit: editBaseUnit.trim(), purchaseUnit: editPurchaseUnit.trim() || null, conversionFactor: Number(editConversionFactor) }) : Promise.reject(new Error('Selecione um insumo')),
    onSuccess: () => { success('Unidade de medida atualizada'); qc.invalidateQueries({ queryKey: ['ingredients'] }); reset(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível atualizar a unidade de medida'),
  });
  const deleteIngredient = useMutation({
    mutationFn: (id: string) => api.delete(`/ingredients/${id}`),
    onSuccess: () => {
      success('Embalagem excluído');
      qc.invalidateQueries({ queryKey: ['ingredients'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível excluir o insumo'),
  });
  const registerPurchase = useMutation({
    mutationFn: () => selectedIngredient ? api.post(`/ingredients/${selectedIngredient.id}/purchases`, {
      quantity: Number(quantity), unit: selectedIngredient.purchaseUnit || selectedIngredient.baseUnit,
      totalCost: Number(purchaseTotal), supplier: supplier.trim() || undefined,
    }) : Promise.reject(new Error('Selecione um insumo')),
    onSuccess: () => { success('Compra registrada e custo médio atualizado'); qc.invalidateQueries({ queryKey: ['ingredients'] }); qc.invalidateQueries({ queryKey: ['products'] }); reset(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível registrar a compra'),
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState />;

  return <>
    <div className="mb-3 flex flex-wrap justify-end gap-2">
      <Button size="sm" variant="outline" onClick={() => setMode('purchase')} disabled={!packagingData.length} icon={<ShoppingBag className="h-4 w-4" />}>Registrar compra</Button>
      <Button size="sm" onClick={() => setMode('create')} icon={<Plus className="h-4 w-4" />}>Nova embalagem</Button>
    </div>
    {!packagingCategory ? <EmptyState title="Categoria de embalagens não encontrada" description="Cadastre a categoria 'Embalagens e Descartáveis' entre as categorias de insumos para começar." /> : !packagingData.length ? <EmptyState title="Nenhuma embalagem cadastrada" description="Cadastre caixas, sacolas, potes e outros materiais nesta categoria." /> : <>
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <Input label="Buscar embalagem" value={searchName} onChange={(e) => setSearchName(e.target.value)} placeholder="Digite o nome da embalagem..." />
        <Select label="Filtrar por categoria" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} options={[{ value: '', label: 'Todas as categorias' }, ...categories.filter(c => c.active && c.id === packagingCategory?.id).map(c => ({ value: c.id, label: c.name }))]} />
      </div>
      {filteredIngredients.length === 0 ? <EmptyState title="Nenhuma embalagem encontrada" description="Tente alterar o nome ou o filtro selecionado." /> : <DataTable rowKey={(i) => i.id} data={filteredIngredients} columns={[
      { key: 'name', header: 'Insumo' },
      { key: 'category', header: 'Categoria', render: (i) => <Select value={i.categoryId ?? ''} onChange={(e) => updateCategory.mutate({id:i.id, categoryId:e.target.value})} options={[{value:'',label:'Sem categoria'}, ...categories.filter(c=>c.active && c.id === packagingCategory?.id).map(c=>({value:c.id,label:c.name}))]} /> },
      { key: 'baseUnit', header: 'Unidade base' },
      { key: 'purchaseUnit', header: 'Unidade de compra', render: (i) => i.purchaseUnit || i.baseUnit },
      { key: 'averageCost', header: 'Custo médio / unidade base', render: (i) => formatUnitCost(i.averageCost) },
      { key: 'stock', header: 'Estoque', render: (i) => `${formatNumber(i.inventory?.currentQuantity ?? 0)} ${i.baseUnit}` },
      { key: 'action', header: 'Ação', render: (i) => <div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={() => { setSelected(i); setEditBaseUnit(i.baseUnit); setEditPurchaseUnit(i.purchaseUnit || i.baseUnit); setEditConversionFactor(String(i.conversionFactor ?? 1)); setMode('edit'); }}>Unidade</Button><Button size="sm" variant="outline" onClick={() => { setSelected(i); setMode('purchase'); }}>Comprar</Button><Button size="sm" variant="danger" className="px-2" title={`Excluir insumo ${i.name}`} aria-label={`Excluir insumo ${i.name}`} disabled={deleteIngredient.isPending} onClick={() => { if (window.confirm(`Deseja realmente excluir o insumo "${i.name}"? O histórico será preservado. Essa ação não poderá ser desfeita.`)) deleteIngredient.mutate(i.id); }} icon={<Trash2 className="h-4 w-4" />} /></div> },
    ]} />}
    </>}
    <Modal open={mode === 'create'} onClose={reset} title="Cadastrar embalagem" className="max-w-lg">
      <div className="space-y-3">
        <Input label="Nome da embalagem" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Mussarela" />
        <Select label="Categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{value:'',label:'Sem categoria'}, ...categories.filter(c=>c.active).map(c=>({value:c.id,label:c.name}))]} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Unidade base (g, ml, un)" value={baseUnit} onChange={(e) => setBaseUnit(e.target.value)} />
          <Input label="Unidade de compra (kg, L, pacote)" value={purchaseUnit} onChange={(e) => setPurchaseUnit(e.target.value)} />
          <Input label="Conversão para unidade base" type="number" min="0.000001" step="0.001" value={conversionFactor} onChange={(e) => setConversionFactor(e.target.value)} />
        </div>
        <p className="text-xs text-ink-muted">Exemplo: 1 kg = 1.000 g. Informe quantas unidades base existem em uma unidade de compra.</p>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={reset}>Cancelar</Button><Button loading={createIngredient.isPending} disabled={!name.trim() || !baseUnit.trim()} onClick={() => createIngredient.mutate()}>Salvar insumo</Button></div>
      </div>
    </Modal>
    <Modal open={mode === 'edit'} onClose={reset} title={selected ? `Alterar unidade · ${selected.name}` : 'Alterar unidade'} className="max-w-lg">
      <div className="space-y-3">
        <Input label="Unidade base (g, ml, un)" value={editBaseUnit} onChange={(e) => setEditBaseUnit(e.target.value)} />
        <Input label="Unidade de compra (kg, L, pacote)" value={editPurchaseUnit} onChange={(e) => setEditPurchaseUnit(e.target.value)} />
        <Input label="Conversão para unidade base" type="number" min="0.000001" step="0.001" value={editConversionFactor} onChange={(e) => setEditConversionFactor(e.target.value)} />
        <p className="text-xs text-ink-muted">Exemplo: unidade base g e unidade de compra kg: 1 kg = 1.000 g. A alteração da unidade base só é permitida quando o insumo não possui estoque nem está vinculado a uma ficha técnica. Nesse caso, altere somente a unidade de compra e a conversão.</p>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={reset}>Cancelar</Button><Button loading={updateMeasurement.isPending} disabled={!editBaseUnit.trim() || !editPurchaseUnit.trim() || Number(editConversionFactor) <= 0} onClick={() => updateMeasurement.mutate()}>Salvar alterações</Button></div>
      </div>
    </Modal>
    <Modal open={mode === 'purchase'} onClose={reset} title={selectedIngredient ? `Registrar compra · ${selectedIngredient.name}` : 'Registrar compra'} className="max-w-lg">
      <div className="space-y-3">
        {!selected && <div className="space-y-3">
          <Input label="Buscar insumo" value={purchaseSearch} onChange={(e) => setPurchaseSearch(e.target.value)} placeholder="Digite o nome do insumo..." />
          <div className="grid max-h-72 gap-2 overflow-y-auto">
            {purchaseIngredients.length ? purchaseIngredients.map((item) => <button key={item.id} type="button" onClick={() => setSelected(item)} className="rounded-md border border-line p-3 text-left text-sm hover:bg-surface-muted">{item.name} · {item.purchaseUnit || item.baseUnit}</button>) : <EmptyState title="Nenhum insumo encontrado" description="Tente buscar por outro nome." />}
          </div>
        </div>}
        {selectedIngredient && <>
          <p className="text-sm text-ink-muted">Custo médio atual: {formatUnitCost(selectedIngredient.averageCost)} por {selectedIngredient.baseUnit}.</p>
          <Input label={`Quantidade comprada (${selectedIngredient.purchaseUnit || selectedIngredient.baseUnit})`} type="number" min="0.001" step="0.001" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          <Input label="Valor total pago (R$)" type="number" min="0" step="0.01" value={purchaseTotal} onChange={(e) => setPurchaseTotal(e.target.value)} />
          <Input label="Fornecedor (opcional)" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={reset}>Cancelar</Button><Button loading={registerPurchase.isPending} disabled={Number(quantity) <= 0 || Number(purchaseTotal) < 0 || !purchaseTotal} onClick={() => registerPurchase.mutate()}>Registrar compra</Button></div>
        </>}
      </div>
    </Modal>
  </>;
}
