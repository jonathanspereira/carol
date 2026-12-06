'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface Product { id: string; name: string; salePrice: string; totalCost?: string; ingredientCost?: string; packagingCost?: string; laborCost?: string; indirectCost?: string; costPrice?: string; options?: Option[]; }
interface Option { id: string; name: string; type: string; priceDelta: string; costDelta?: string; }
interface RecipeItem { id: string; ingredientId: string; quantity: string; unit: string; wasteFactorPercent?: string; ingredient?: { name: string }; }
interface Recipe { id: string; yieldQuantity: string; yieldUnit?: string; laborCost?: string; packagingCost?: string; indirectCost?: string; items: RecipeItem[]; }

export function ProductModal({ productId, open, onClose }: { productId: string | null; open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState('geral'); const [stage, setStage] = useState('ficha');
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: product, isLoading } = useQuery({ queryKey: ['product', productId], enabled: !!productId && open, queryFn: () => api.get<Product>(`/products/${productId}`) });
  const { data: recipe } = useQuery({ queryKey: ['recipe', productId], enabled: !!productId && open, queryFn: () => api.get<Recipe | null>(`/recipes/product/${productId}`) });

  const invalidate = () => { qc.invalidateQueries({ queryKey: ['product', productId] }); qc.invalidateQueries({ queryKey: ['recipe', productId] }); qc.invalidateQueries({ queryKey: ['products'] }); };
  const saveRecipe = useMutation({ mutationFn: (payload: unknown) => api.put(`/recipes/product/${productId}`, payload), onSuccess: () => { success('Precificação atualizada'); invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const addAddon = useMutation({ mutationFn: (b: Record<string, unknown>) => api.post(`/products/${productId}/options`, b), onSuccess: () => { invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });

  // local editable state
  const [salePrice, setSalePrice] = useState(''); const [packaging, setPackaging] = useState(''); const [labor, setLabor] = useState('');
  useEffect(() => { if (recipe) { setPackaging(String(recipe.packagingCost ?? '0')); setLabor(String(recipe.laborCost ?? '0')); } }, [recipe]);
  useEffect(() => { if (product) setSalePrice(String(product.salePrice)); }, [product]);

  const totalCost = Number(product?.totalCost ?? 0);

  return <Modal open={open} onClose={onClose} title={product ? `Produto · ${product.name}` : 'Produto'} className="max-w-3xl">
    {isLoading || !product ? <LoadingState /> : <>
      <div className="mb-4"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'geral', label: 'Geral' }, { value: 'receita', label: 'Receita' }, { value: 'adicionais', label: 'Adicionais' }, { value: 'precificacao', label: 'Precificação' }]} /></div>

      {tab === 'geral' && <Card><div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nome" value={product.name} readOnly />
        <div><label className="mb-1 block text-sm font-medium">Preço de custo (calculado)</label><p className="h-10 rounded-md border border-line bg-surface-muted px-3 py-2 text-sm">{formatCurrency(totalCost)}</p><p className="mt-1 text-xs text-ink-muted">Calculado pela precificação.</p></div>
        <Input label="Valor de venda (R$)" type="number" step="0.01" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} />
        <div className="flex items-end"><Button size="sm" onClick={() => api.patch(`/products/${productId}`, { salePrice: Number(salePrice) }).then(invalidate).catch((e) => error(String(e)))}>Salvar venda</Button></div>
      </div></Card>}

      {tab === 'receita' && <Card title="Receita"><RecipeEditor recipe={recipe} onSave={(p) => saveRecipe.mutate(p)} saving={saveRecipe.isPending} /></Card>}

      {tab === 'adicionais' && <Card title="Adicionais"><AddonsList options={product.options ?? []} onAdd={(b) => addAddon.mutate(b)} /></Card>}

      {tab === 'precificacao' && <Card title="Precificação">
        <div className="mb-3"><Tabs value={stage} onChange={setStage} tabs={[{ value: 'ficha', label: 'Ficha técnica' }, { value: 'embalagem', label: 'Embalagem' }, { value: 'mao', label: 'Mão de obra' }]} /></div>
        {stage === 'ficha' && <RecipeEditor recipe={recipe} onSave={(p) => saveRecipe.mutate(p)} saving={saveRecipe.isPending} hideCosts />}
        {stage === 'embalagem' && <CostEditor label="Embalagem (R$)" value={packaging} onChange={setPackaging} onSave={() => saveRecipe.mutate(recipePayload(recipe, { packagingCost: Number(packaging) }))} />}
        {stage === 'mao' && <CostEditor label="Mão de obra (R$)" value={labor} onChange={setLabor} onSave={() => saveRecipe.mutate(recipePayload(recipe, { laborCost: Number(labor) }))} />}
        <div className="mt-4 rounded-md bg-surface-muted p-3 text-sm"><Row l="Custo insumos" v={formatCurrency(product.ingredientCost ?? 0)} /><Row l="Embalagem" v={formatCurrency(product.packagingCost ?? 0)} /><Row l="Mão de obra" v={formatCurrency(product.laborCost ?? 0)} /><Row l="Indiretos" v={formatCurrency(product.indirectCost ?? 0)} /><div className="border-t border-line pt-1"><Row l="Custo total" v={formatCurrency(totalCost)} bold /></div></div>
      </Card>}
    </>}
  </Modal>;
}

function recipePayload(recipe: Recipe | null | undefined, patch: Record<string, unknown>) { return { yieldQuantity: Number(recipe?.yieldQuantity ?? 1), yieldUnit: recipe?.yieldUnit ?? 'unit', laborCost: Number(recipe?.laborCost ?? 0), packagingCost: Number(recipe?.packagingCost ?? 0), indirectCost: Number(recipe?.indirectCost ?? 0), ...patch, items: (recipe?.items ?? []).map((i) => ({ ingredientId: i.ingredientId, quantity: Number(i.quantity), unit: i.unit, wasteFactorPercent: Number(i.wasteFactorPercent ?? 0) })) }; }

function RecipeEditor({ recipe, onSave, saving, hideCosts }: { recipe: Recipe | null | undefined; onSave: (p: unknown) => void; saving?: boolean; hideCosts?: boolean }) {
  const [yieldQuantity, setYieldQuantity] = useState('1'); const [laborCost, setLaborCost] = useState('0'); const [packagingCost, setPackagingCost] = useState('0');
  useEffect(() => { if (recipe) { setYieldQuantity(String(recipe.yieldQuantity ?? '1')); setLaborCost(String(recipe.laborCost ?? '0')); setPackagingCost(String(recipe.packagingCost ?? '0')); } }, [recipe]);
  const items = (recipe?.items ?? []).map((i) => ({ ingredientId: i.ingredientId, quantity: Number(i.quantity), unit: i.unit, wasteFactorPercent: Number(i.wasteFactorPercent ?? 0) }));
  const save = () => onSave({ yieldQuantity: Number(yieldQuantity), yieldUnit: recipe?.yieldUnit ?? 'unit', laborCost: Number(laborCost), packagingCost: Number(packagingCost), indirectCost: Number(recipe?.indirectCost ?? 0), items });
  return <div className="space-y-2">
    <ul className="space-y-1 text-xs">{(recipe?.items ?? []).length === 0 ? <li className="text-ink-subtle">Sem insumos.</li> : (recipe?.items ?? []).map((i) => <li key={i.id} className="flex justify-between"><span>{i.ingredient?.name ?? i.ingredientId}</span><span>{i.quantity} {i.unit}</span></li>)}</ul>
    <Input label="Rendimento" type="number" value={yieldQuantity} onChange={(e) => setYieldQuantity(e.target.value)} />
    {!hideCosts && <div className="grid grid-cols-2 gap-2"><Input label="Mão de obra (R$)" type="number" step="0.01" value={laborCost} onChange={(e) => setLaborCost(e.target.value)} /><Input label="Embalagem (R$)" type="number" step="0.01" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} /></div>}
    <Button size="sm" loading={saving} onClick={save}>Salvar</Button>
  </div>;
}

function CostEditor({ label, value, onChange, onSave }: { label: string; value: string; onChange: (v: string) => void; onSave: () => void }) { return <div className="space-y-2"><Input label={label} type="number" step="0.01" value={value} onChange={(e) => onChange(e.target.value)} /><Button size="sm" onClick={onSave}>Salvar</Button></div>; }

function AddonsList({ options, onAdd }: { options: Option[]; onAdd: (b: Record<string, unknown>) => void }) { const [name, setName] = useState(''); const [priceDelta, setPriceDelta] = useState('0'); return <div className="space-y-2">
  <ul className="space-y-1 text-xs">{options.length === 0 ? <li className="text-ink-subtle">Sem adicionais.</li> : options.map((o) => <li key={o.id} className="flex justify-between"><span>{o.name}</span><span>+{formatCurrency(o.priceDelta)}</span></li>)}</ul>
  <div className="grid grid-cols-[1fr_100px_auto] gap-2"><Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} /><Input label="+R$" type="number" step="0.01" value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} /><div className="flex items-end"><Button size="sm" onClick={() => { if (name) { onAdd({ name, type: 'ADDON', priceDelta: Number(priceDelta) }); setName(''); setPriceDelta('0'); } }}>+</Button></div></div>
</div>; }

function Row({ l, v, bold }: { l: string; v: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}><span className="text-ink-muted">{l}</span><span>{v}</span></div>; }
