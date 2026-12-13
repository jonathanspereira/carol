'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { ChannelPricingEditor } from './ChannelPricingEditor';

interface Category { id: string; name: string; type?: string; }
interface Variation { id: string; name: string; value: string; priceDelta: string; active: boolean; }
interface Option {
  id: string;
  name: string;
  type: string;
  priceDelta: string;
  costDelta?: string;
  required?: boolean;
  minSelect?: number;
  maxSelect?: number;
  valuesJson?: Array<{ value: string; priceDelta?: number }> | null;
}
interface Product {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  categoryId?: string | null;
  salePrice: string;
  channelPrices?: Record<string, number | string> | null;
  totalCost?: string;
  profitMarginPercent?: string;
  ingredientCost?: string;
  packagingCost?: string;
  laborCost?: string;
  indirectCost?: string;
  costPrice?: string;
  active: boolean;
  available: boolean;
  supportsHalfAndHalf: boolean;
  allowsAddons: boolean;
  variations?: Variation[];
  options?: Option[];
}
interface RecipeItem { id: string; ingredientId: string; quantity: string; unit: string; wasteFactorPercent?: string; ingredient?: { name: string }; }
interface IngredientOption { id: string; name: string; baseUnit: string; averageCost: string; categoryId?: string | null; category?: { id: string; name: string; type?: string } | null; }
interface CardFee { method: string; cardType?: string; installments: number; percentageFee: number | string; fixedFee: number | string; active: boolean; }
interface Recipe { id: string; yieldQuantity: string; yieldUnit?: string; laborCost?: string; preparationTimeMinutes?: number; packagingCost?: string; indirectCost?: string; items: RecipeItem[]; }

export function ProductModal({ productId, open, onClose }: { productId: string | null; open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState('geral');
  const [stage, setStage] = useState('ficha');
  const qc = useQueryClient();
  const { success, error } = useToast();
  const { data: product, isLoading } = useQuery({
    queryKey: ['product', productId],
    enabled: !!productId && open,
    queryFn: () => api.get<Product>(`/products/${productId}`),
  });
  const { data: recipe } = useQuery({
    queryKey: ['recipe', productId],
    enabled: !!productId && open,
    queryFn: () => api.get<Recipe | null>(`/recipes/product/${productId}`),
  });
  const { data: pricingSettings } = useQuery({
    queryKey: ['settings'],
    enabled: open,
    queryFn: () => api.get<{ defaultProfitMarginPercent?: number | string; fixedCostAllocationPercent?: number | string; taxRatePercent?: number | string }>('/settings'),
  });
  const { data: cardFees = [] } = useQuery({
    queryKey: ['settings', 'card-fees'],
    enabled: open,
    queryFn: () => api.get<CardFee[]>('/settings/card-fees'),
  });
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    enabled: open,
    queryFn: () => api.get<Category[]>('/categories?type=PRODUCT'),
  });
  const { data: ingredientCategories = [] } = useQuery({
    queryKey: ['categories', 'INGREDIENT'],
    enabled: open,
    queryFn: () => api.get<Category[]>('/categories?type=INGREDIENT'),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['product', productId] });
    qc.invalidateQueries({ queryKey: ['recipe', productId] });
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const saveProduct = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch(`/products/${productId}`, payload),
    onSuccess: () => { success('Produto atualizado'); invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao atualizar produto'),
  });
  const saveRecipe = useMutation({
    mutationFn: (payload: unknown) => api.put(`/recipes/product/${productId}`, payload),
    onSuccess: () => { success('Precificação atualizada'); invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });
  const addVariation = useMutation({
    mutationFn: (b: Record<string, unknown>) => api.post(`/products/${productId}/variations`, b),
    onSuccess: () => { success('Variação adicionada'); invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });
  const deleteVariation = useMutation({
    mutationFn: (vid: string) => api.delete(`/products/${productId}/variations/${vid}`),
    onSuccess: () => { invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });
  const addAddon = useMutation({
    mutationFn: (b: Record<string, unknown>) => api.post(`/products/${productId}/options`, b),
    onSuccess: () => { success('Opção adicionada'); invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });
  const deleteOption = useMutation({
    mutationFn: (oid: string) => api.delete(`/products/${productId}/options/${oid}`),
    onSuccess: () => { invalidate(); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro'),
  });

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const handleImageSelection = (file?: File) => {
    if (!file) { setImageFile(null); return; }
    if (file.size > 5 * 1024 * 1024) {
      error('A imagem deve ter no máximo 5 MB.');
      return;
    }
    setImageFile(file);
  };
  const [categoryId, setCategoryId] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [active, setActive] = useState(true);
  const [available, setAvailable] = useState(true);
  const [supportsHalfAndHalf, setSupportsHalfAndHalf] = useState(false);
  const [allowsAddons, setAllowsAddons] = useState(true);
  const [packaging, setPackaging] = useState('');
  const [preparationTimeMinutes, setPreparationTimeMinutes] = useState('0');

  useEffect(() => {
    if (recipe) {
      setPackaging(String(recipe.packagingCost ?? '0'));
      setPreparationTimeMinutes(String(recipe.preparationTimeMinutes ?? 0));
    }
  }, [recipe]);

  useEffect(() => {
    if (product) {
      setName(product.name);
      setDescription(product.description ?? '');
      setImageUrl(product.imageUrl ?? '');
      setImageFile(null);
      setCategoryId(product.categoryId ?? '');
      setSalePrice(String(product.salePrice));
      setActive(product.active);
      setAvailable(product.available);
      setSupportsHalfAndHalf(product.supportsHalfAndHalf);
      setAllowsAddons(product.allowsAddons);
    }
  }, [product]);

  useEffect(() => {
    if (!imageFile) { setImagePreview(''); return; }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  const uploadImage = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post<{ imageUrl: string }>('/products/upload-image', formData);
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao enviar imagem'),
  });

  const totalCost = Number(product?.totalCost ?? 0);
  const fixedRate = Number(pricingSettings?.fixedCostAllocationPercent ?? 0) / 100;
  const taxRate = Number(pricingSettings?.taxRatePercent ?? 0) / 100;
  const productMarginPercent = Number(product?.profitMarginPercent ?? 0);
  const defaultMarginPercent = Number(pricingSettings?.defaultProfitMarginPercent ?? 0);
  const marginRate = (productMarginPercent > 0 ? productMarginPercent : defaultMarginPercent) / 100;
  const priceDenominator = 1 - fixedRate - taxRate - marginRate;
  const suggestedPrice = priceDenominator > 0 ? totalCost / priceDenominator : 0;
  const currentSalePrice = Number(product?.salePrice ?? 0);
  const estimatedProfit = currentSalePrice - totalCost - (currentSalePrice * fixedRate) - (currentSalePrice * taxRate);
  const estimatedProfitPercent = currentSalePrice > 0 ? (estimatedProfit / currentSalePrice) * 100 : 0;
  const cardSuggestedPrices = cardFees.filter((fee) => fee.active && (fee.method === 'DEBIT_CARD' || fee.method === 'CREDIT_CARD')).map((fee) => {
    const feeRate = Number(fee.percentageFee ?? 0) / 100;
    const denominator = 1 - fixedRate - taxRate - marginRate - feeRate;
    const price = denominator > 0 ? (totalCost + Number(fee.fixedFee ?? 0)) / denominator : 0;
    const label = fee.method === 'DEBIT_CARD' ? 'Débito' : `Crédito · ${fee.installments}x`;
    return { key: `${fee.method}-${fee.installments}`, label, price };
  });

  return (
    <Modal open={open} onClose={onClose} title={product ? `Produto · ${product.name}` : 'Produto'} className="max-w-3xl">
      {isLoading || !product ? (
        <LoadingState />
      ) : (
        <>
          <div className="mb-4">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'geral', label: 'Geral e Cardápio' },
                { value: 'adicionais', label: 'Variações e Adicionais' },
                { value: 'precificacao', label: 'Precificação' },
                { value: 'canais', label: 'Preços por canal' },
              ]}
            />
          </div>

          {tab === 'geral' && (
            <Card>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} />
                <Select
                  label="Categoria"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  options={[
                    { value: '', label: 'Sem categoria' },
                    ...categories.map((c) => ({ value: c.id, label: c.name })),
                  ]}
                />
                <Input
                  label="Valor de venda (R$)"
                  type="number"
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                />
                <div>
                  <label className="mb-1 block text-sm font-medium">Preço de custo (calculado)</label>
                  <p className="h-10 rounded-md border border-line bg-surface-muted px-3 py-2 text-sm">
                    {formatCurrency(totalCost)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">Lucro estimado: <strong className={estimatedProfit >= 0 ? 'text-emerald-700' : 'text-danger'}>{formatCurrency(estimatedProfit)}</strong> ({estimatedProfitPercent.toFixed(1)}%)</p>
                </div>
                <div className="sm:col-span-2 space-y-2">
                  <label className="block text-sm font-medium">Foto do produto no cardápio</label>
                  <div className="flex flex-wrap items-center gap-3">
                    {(imagePreview || imageUrl) ? (
                      <img src={imagePreview || imageUrl} alt="Prévia do produto" className="h-24 w-24 rounded-lg border border-line object-cover" />
                    ) : (
                      <div className="flex h-24 w-24 items-center justify-center rounded-lg border border-dashed border-line bg-surface-muted text-ink-muted"><Upload size={22} /></div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-line px-3 py-2 text-sm font-medium hover:bg-surface-muted">
                        <Upload size={16} /> Escolher foto
                        <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => handleImageSelection(e.target.files?.[0])} />
                      </label>
                      {(imageFile || imageUrl) && <Button type="button" size="sm" variant="secondary" onClick={() => { setImageFile(null); setImageUrl(''); }}><X size={15} /> Remover foto</Button>}
                    </div>
                  </div>
                  <p className="text-xs text-ink-muted">Envie JPG, PNG ou WEBP de até 5 MB. A imagem será armazenada como Base64 no banco de dados e exibida no cardápio online.</p>
                  {imageFile && <p className="text-xs text-ink-muted">Selecionada: {imageFile.name}</p>}
                </div>
                <div className="sm:col-span-2">
                  <Textarea
                    label="Descrição pública"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Descrição exibida no cardápio online..."
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
                <Switch label="Ativo (exibir no cardápio)" checked={active} onCheckedChange={setActive} />
                <Switch label="Disponível para pedidos" checked={available} onCheckedChange={setAvailable} />
                <Switch label="Permitir meio a meio" checked={supportsHalfAndHalf} onCheckedChange={setSupportsHalfAndHalf} />
                <Switch label="Permitir adicionais" checked={allowsAddons} onCheckedChange={setAllowsAddons} />
              </div>

              <div className="mt-4 flex justify-end">
                <Button
                  size="sm"
                  loading={saveProduct.isPending || uploadImage.isPending}
                  onClick={async () => {
                    let savedImageUrl = imageUrl.trim() || null;
                    if (imageFile) {
                      const uploaded = await uploadImage.mutateAsync(imageFile);
                      savedImageUrl = uploaded.imageUrl;
                    }
                    saveProduct.mutate({
                      name,
                      description: description.trim() || null,
                      imageUrl: savedImageUrl,
                      categoryId: categoryId || null,
                      salePrice: Number(salePrice),
                      active,
                      available,
                      supportsHalfAndHalf,
                      allowsAddons,
                    });
                  }}
                >
                  Salvar produto
                </Button>
              </div>
            </Card>
          )}

          {tab === 'canais' && <ChannelPricingEditor productId={product.id} initialPrices={product.channelPrices ?? {}} basePrice={Number(product.salePrice)} />}

          {tab === 'adicionais' && (
            <div className="space-y-4">
              <Card title="Variações / Tamanhos">
                <VariationsList
                  variations={product.variations ?? []}
                  onAdd={(b) => addVariation.mutate(b)}
                  onDelete={(vid) => deleteVariation.mutate(vid)}
                />
              </Card>
              <Card title="Opções e Adicionais">
                <AddonsList
                  options={product.options ?? []}
                  onAdd={(b) => addAddon.mutate(b)}
                  onDelete={(oid) => deleteOption.mutate(oid)}
                />
              </Card>
            </div>
          )}

          {tab === 'precificacao' && (
            <Card title="Precificação">
              <div className="mb-3">
                <Tabs
                  value={stage}
                  onChange={setStage}
                  tabs={[
                    { value: 'ficha', label: 'Ficha técnica' },
                    { value: 'embalagem', label: 'Embalagem' },
                    { value: 'mao', label: 'Tempo de preparo' },
                  ]}
                />
              </div>
              {stage === 'ficha' && (
                <RecipeEditor recipe={recipe} onSave={(p) => saveRecipe.mutate(p)} saving={saveRecipe.isPending} hideCosts />
              )}
              {stage === 'embalagem' && (
                <PackagingEditor
                  savedCost={packaging}
                  categories={ingredientCategories}
                  onSave={(cost) => {
                    setPackaging(String(cost));
                    saveRecipe.mutate(recipePayload(recipe, { packagingCost: cost }));
                  }}
                  saving={saveRecipe.isPending}
                />
              )}
              {stage === 'mao' && (
                <div className="space-y-2">
                  <Input label="Tempo de preparo (minutos)" type="number" min="0" step="1" placeholder="Ex.: 30" value={preparationTimeMinutes} onChange={(e) => setPreparationTimeMinutes(e.target.value)} />
                  <p className="text-xs text-ink-muted">Informe somente o tempo gasto para preparar este produto, em minutos. Não informe valores em reais: o CAROL calcula o custo automaticamente usando o pró-labore por hora de Administrar Loja.</p>
                  <Button size="sm" onClick={() => saveRecipe.mutate(recipePayload(recipe, { preparationTimeMinutes: Number(preparationTimeMinutes), laborCost: 0 }))}>Salvar tempo (minutos)</Button>
                </div>
              )}
              <div className="mt-4 rounded-md bg-surface-muted p-3 text-sm">
                <Row l="Custo insumos" v={formatCurrency(product.ingredientCost ?? 0)} />
                <Row l="Embalagem" v={formatCurrency(product.packagingCost ?? 0)} />
                <Row l="Mão de obra" v={formatCurrency(product.laborCost ?? 0)} />
                <div className="mt-2 border-t border-line pt-2">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Custos indiretos</p>
                  <Row l={`Despesas fixas (${fixedRate * 100}% do preço)`} v={formatCurrency(currentSalePrice * fixedRate)} />
                  <Row l={`Impostos (${taxRate * 100}% do preço)`} v={formatCurrency(currentSalePrice * taxRate)} />
                  <Row l="Outros custos indiretos" v={formatCurrency(product.indirectCost ?? 0)} />
                  <Row l="Total de custos indiretos" v={formatCurrency((currentSalePrice * fixedRate) + (currentSalePrice * taxRate) + Number(product.indirectCost ?? 0))} bold />
                </div>
                <div className="border-t border-line pt-1">
                  <Row l="CMV (insumos + embalagem)" v={formatCurrency(Number(product.ingredientCost ?? 0) + Number(product.packagingCost ?? 0))} />
                <Row l="Custo total com mão de obra" v={formatCurrency(totalCost)} bold />
                <Row l="Preço de venda atual" v={formatCurrency(product.salePrice)} />
                <Row l="Lucro estimado no preço atual" v={formatCurrency(estimatedProfit)} bold />
                <Row l="Margem estimada atual" v={`${estimatedProfitPercent.toFixed(2)}%`} />
                <Row l="Preço sugerido" v={suggestedPrice > 0 ? formatCurrency(suggestedPrice) : 'Configure percentuais menores que 100%'} bold />
                {suggestedPrice > 0 && priceDenominator >= 0.9999 && <p className="mt-2 text-xs text-amber-700">O preço sugerido está igual ao custo porque margem de lucro, impostos e custos fixos estão configurados em 0%. Configure os percentuais em Administrar Loja para calcular um preço com margem.</p>}
                {cardSuggestedPrices.map((fee) => <Row key={fee.key} l={`Preço sugerido · ${fee.label}`} v={fee.price > 0 ? formatCurrency(fee.price) : 'Percentuais excedem 100%'} />)}
                </div>
              </div>
            </Card>
          )}
        </>
      )}
    </Modal>
  );
}

function recipePayload(recipe: Recipe | null | undefined, patch: Record<string, unknown>) {
  return {
    yieldQuantity: Number(recipe?.yieldQuantity ?? 1),
    yieldUnit: recipe?.yieldUnit ?? 'unit',
    laborCost: 0,
    preparationTimeMinutes: Number(recipe?.preparationTimeMinutes ?? 0),
    packagingCost: Number(recipe?.packagingCost ?? 0),
    indirectCost: Number(recipe?.indirectCost ?? 0),
    ...patch,
    items: (recipe?.items ?? []).map((i) => ({
      ingredientId: i.ingredientId,
      quantity: Number(i.quantity),
      unit: i.unit,
      wasteFactorPercent: Number(i.wasteFactorPercent ?? 0),
    })),
  };
}

function RecipeEditor({
  recipe,
  onSave,
  saving,
  hideCosts,
}: {
  recipe: Recipe | null | undefined;
  onSave: (p: unknown) => void;
  saving?: boolean;
  hideCosts?: boolean;
}) {
  const [yieldQuantity, setYieldQuantity] = useState('1');
  const [packagingCost, setPackagingCost] = useState('0');
  const [items, setItems] = useState<Array<{ ingredientId: string; quantity: string; unit: string; wasteFactorPercent: string }>>([]);
  const [ingredientSearch, setIngredientSearch] = useState('');
  const { data: ingredients = [] } = useQuery({
    queryKey: ['ingredients'],
    queryFn: () => api.get<IngredientOption[]>('/ingredients'),
  });

  useEffect(() => {
    setYieldQuantity(String(recipe?.yieldQuantity ?? '1'));
    setPackagingCost(String(recipe?.packagingCost ?? '0'));
    setItems((recipe?.items ?? []).map((item) => ({
      ingredientId: item.ingredientId,
      quantity: String(item.quantity),
      unit: item.unit,
      wasteFactorPercent: String(item.wasteFactorPercent ?? '0'),
    })));
  }, [recipe]);

  const save = () => onSave({
    yieldQuantity: Number(yieldQuantity),
    yieldUnit: recipe?.yieldUnit ?? 'unit',
    laborCost: 0,
    packagingCost: Number(packagingCost),
    indirectCost: Number(recipe?.indirectCost ?? 0),
    items: items.filter((item) => item.ingredientId && Number(item.quantity) > 0).map((item) => ({
      ingredientId: item.ingredientId,
      quantity: Number(item.quantity),
      unit: item.unit,
      wasteFactorPercent: Number(item.wasteFactorPercent) || 0,
    })),
  });

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input label="Rendimento da receita" type="number" min="0.001" step="0.001" value={yieldQuantity} onChange={(e) => setYieldQuantity(e.target.value)} />
        {!hideCosts && <Input label="Embalagem (R$)" type="number" min="0" step="0.01" value={packagingCost} onChange={(e) => setPackagingCost(e.target.value)} />}
      </div>
      <div className="space-y-3">
        <p className="text-sm font-semibold">Insumos da ficha técnica</p>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Input label="Buscar insumo pelo nome" placeholder="Digite o nome do insumo..." value={ingredientSearch} onChange={(e) => setIngredientSearch(e.target.value)} />
          </div>
          <Button type="button" size="sm" variant="outline" disabled={!ingredientSearch.trim() || !ingredients.some((ingredient) => ingredient.name.toLocaleLowerCase('pt-BR').includes(ingredientSearch.trim().toLocaleLowerCase('pt-BR')) && !items.some((item) => item.ingredientId === ingredient.id))} onClick={() => {
            const match = ingredients.find((ingredient) => ingredient.name.toLocaleLowerCase('pt-BR').includes(ingredientSearch.trim().toLocaleLowerCase('pt-BR')) && !items.some((item) => item.ingredientId === ingredient.id));
            if (!match) return;
            setItems((current) => [...current, { ingredientId: match.id, quantity: '1', unit: match.baseUnit, wasteFactorPercent: '0' }]);
            setIngredientSearch('');
          }}><Plus className="mr-1 h-4 w-4" />Adicionar</Button>
        </div>
        {ingredientSearch.trim() && (
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-line p-2">
            {ingredients.filter((ingredient) => ingredient.name.toLocaleLowerCase('pt-BR').includes(ingredientSearch.trim().toLocaleLowerCase('pt-BR')) && !items.some((item) => item.ingredientId === ingredient.id)).slice(0, 8).map((ingredient) => (
              <div key={ingredient.id} className="flex items-center justify-between gap-2 rounded px-2 py-1.5 text-sm hover:bg-surface-muted">
                <span>{ingredient.name} <span className="text-xs text-ink-muted">({ingredient.baseUnit})</span></span>
                <Button type="button" size="sm" variant="outline" onClick={() => {
                  setItems((current) => [...current, { ingredientId: ingredient.id, quantity: '1', unit: ingredient.baseUnit, wasteFactorPercent: '0' }]);
                  setIngredientSearch('');
                }}><Plus className="h-4 w-4" /></Button>
              </div>
            ))}
            {ingredients.filter((ingredient) => ingredient.name.toLocaleLowerCase('pt-BR').includes(ingredientSearch.trim().toLocaleLowerCase('pt-BR')) && !items.some((item) => item.ingredientId === ingredient.id)).length === 0 && <p className="px-2 py-1 text-xs text-ink-muted">Nenhum insumo disponível com esse nome.</p>}
          </div>
        )}
        {items.length === 0 ? <p className="rounded-md bg-surface-muted p-3 text-xs text-ink-muted">Nenhum insumo adicionado. Busque pelo nome e clique no + para incluir.</p> : (
          <DataTable
            rowKey={(row) => row.key}
            data={items.map((item, index) => ({ ...item, key: String(index), ingredient: ingredients.find((ingredient) => ingredient.id === item.ingredientId) }))}
            columns={[
              { key: 'ingredient', header: 'Insumo / custo médio', render: (row) => <div><p className="font-medium">{row.ingredient?.name ?? 'Insumo não encontrado'}</p><p className="text-xs text-ink-muted">{formatCurrency(Number(row.ingredient?.averageCost ?? 0))} / {row.ingredient?.baseUnit ?? row.unit}</p></div> },
              { key: 'quantity', header: 'Quantidade', render: (row) => <Input aria-label={`Quantidade de ${row.ingredient?.name ?? 'insumo'}`} type="number" min="0" step="0.001" value={row.quantity} onChange={(e) => setItems((current) => current.map((item, i) => i === Number(row.key) ? { ...item, quantity: e.target.value } : item))} /> },
              { key: 'unit', header: 'Unidade base', render: (row) => row.ingredient?.baseUnit ?? row.unit },
              { key: 'waste', header: 'Perda (%)', render: (row) => <Input aria-label={`Perda de ${row.ingredient?.name ?? 'insumo'} (%)`} type="number" min="0" step="0.1" value={row.wasteFactorPercent} onChange={(e) => setItems((current) => current.map((item, i) => i === Number(row.key) ? { ...item, wasteFactorPercent: e.target.value } : item))} /> },
              { key: 'cost', header: 'Custo proporcional', render: (row) => { const qty = Number(row.quantity) || 0; const loss = Number(row.wasteFactorPercent) || 0; return formatCurrency(row.ingredient ? qty * Number(row.ingredient.averageCost || 0) * (1 + loss / 100) : 0); } },
              { key: 'action', header: 'Ação', render: (row) => <Button type="button" size="sm" variant="outline" onClick={() => setItems((current) => current.filter((_, i) => i !== Number(row.key)))}>Remover</Button> },
            ]}
          />
        )}
      </div>
      <Button size="sm" loading={saving} onClick={save}>Salvar ficha técnica</Button>
    </div>
  );
}

function PackagingEditor({ savedCost, categories, onSave, saving }: { savedCost: string; categories: Category[]; onSave: (cost: number) => void; saving?: boolean }) {
  const { data: ingredients = [], isLoading } = useQuery({
    queryKey: ['ingredients', 'packaging-selector'],
    queryFn: () => api.get<IngredientOption[]>('/ingredients'),
    staleTime: 0,
  });
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleLowerCase('pt-BR');
  // "Embalagens" is plural and does not contain the exact substring "embalagem".
  // Use the normalized plural stem and the included category relation as a fallback.
  const packagingCategoryIds = new Set(categories
    .filter((category) => normalize(category.name).includes('embalage') && (!category.type || category.type === 'INGREDIENT'))
    .map((category) => category.id));
  const packagingIngredients = ingredients.filter((ingredient) => {
    const linkedCategoryName = normalize(ingredient.category?.name ?? '');
    const linkedCategoryType = ingredient.category?.type;
    return (!!ingredient.categoryId && packagingCategoryIds.has(ingredient.categoryId))
      || (linkedCategoryName.includes('embalage') && (!linkedCategoryType || linkedCategoryType === 'INGREDIENT'));
  });
  const [items, setItems] = useState<Array<{ ingredientId: string; quantity: string }>>([]);
  const total = items.reduce((sum, item) => {
    const ingredient = packagingIngredients.find((entry) => entry.id === item.ingredientId);
    const quantity = Number(item.quantity);
    return sum + (ingredient && Number.isFinite(quantity) && quantity > 0 ? quantity * Number(ingredient.averageCost ?? 0) : 0);
  }, 0);
  return (
    <div className="space-y-3">
      <div><p className="text-sm font-semibold">Insumos de embalagem</p><p className="text-xs text-ink-muted">Selecione os itens cadastrados na categoria “Embalagens e Descartáveis” e informe a quantidade usada por produto. O custo é calculado pelo custo médio do insumo.</p></div>
      {isLoading ? <LoadingState /> : packagingIngredients.length === 0 ? (
        <p className="rounded-md bg-surface-muted p-3 text-sm text-ink-muted">Nenhum insumo encontrado na categoria de embalagens. Confira se os insumos estão vinculados à categoria de tipo Insumo.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item, index) => {
            const selected = packagingIngredients.find((ingredient) => ingredient.id === item.ingredientId);
            const rowCost = selected ? Number(item.quantity || 0) * Number(selected.averageCost || 0) : 0;
            return <div key={index} className="grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(100px,1fr)_auto] sm:items-end">
              <Select label="Insumo de embalagem" value={item.ingredientId} onChange={(event) => setItems((current) => current.map((row, i) => i === index ? { ...row, ingredientId: event.target.value } : row))} options={[{ value: '', label: 'Selecione um insumo' }, ...packagingIngredients.map((ingredient) => ({ value: ingredient.id, label: ingredient.name + ' (' + ingredient.baseUnit + ')' }))]} />
              <div className="space-y-1"><Input label={selected ? `Quantidade (${selected.baseUnit})` : 'Quantidade'} type="number" min="0" step="0.001" value={item.quantity} onChange={(event) => setItems((current) => current.map((row, i) => i === index ? { ...row, quantity: event.target.value } : row))} /><p className="text-xs text-ink-muted">Custo: {formatCurrency(rowCost)}</p></div>
              <Button size="sm" variant="outline" onClick={() => setItems((current) => current.filter((_, i) => i !== index))}>Remover</Button>
            </div>;
          })}
          <Button size="sm" variant="outline" onClick={() => setItems((current) => [...current, { ingredientId: '', quantity: '1' }])}>+ Adicionar embalagem</Button>
        </div>
      )}
      <div className="rounded-md bg-surface-muted p-3 text-sm"><Row l="Custo calculado das embalagens" v={formatCurrency(total)} bold /><Row l="Custo atualmente salvo" v={formatCurrency(savedCost)} /></div>
      <Button size="sm" loading={saving} disabled={items.length === 0 || items.some((item) => !item.ingredientId || Number(item.quantity) <= 0)} onClick={() => onSave(total)}>Salvar custo de embalagem</Button>
    </div>
  );
}

function VariationsList({
  variations,
  onAdd,
  onDelete,
}: {
  variations: Variation[];
  onAdd: (b: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('Tamanho');
  const [value, setValue] = useState('');
  const [priceDelta, setPriceDelta] = useState('0');
  return (
    <div className="space-y-3">
      <ul className="space-y-1.5 text-xs">
        {variations.length === 0 ? (
          <li className="text-ink-subtle">Nenhuma variação cadastrada.</li>
        ) : (
          variations.map((v) => (
            <li key={v.id} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5">
              <span>
                <strong>{v.name}:</strong> {v.value} ({Number(v.priceDelta) >= 0 ? '+' : ''}
                {formatCurrency(v.priceDelta)})
              </span>
              <button type="button" onClick={() => onDelete(v.id)} className="text-danger hover:opacity-80" aria-label="Remover variação">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))
        )}
      </ul>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[120px_1fr_100px_auto]">
        <Input label="Grupo" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tamanho" />
        <Input label="Valor" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ex: Grande" />
        <Input label="Δ Preço (R$)" type="number" step="0.01" value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} />
        <div className="flex items-end">
          <Button
            size="sm"
            onClick={() => {
              if (name.trim() && value.trim()) {
                onAdd({ name: name.trim(), value: value.trim(), priceDelta: Number(priceDelta) || 0 });
                setValue('');
                setPriceDelta('0');
              }
            }}
          >
            +
          </Button>
        </div>
      </div>
    </div>
  );
}

function AddonsList({
  options,
  onAdd,
  onDelete,
}: {
  options: Option[];
  onAdd: (b: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState('ADDON');
  const [priceDelta, setPriceDelta] = useState('0');
  const [required, setRequired] = useState(false);
  const [maxSelect, setMaxSelect] = useState('1');

  return (
    <div className="space-y-3">
      <ul className="space-y-1.5 text-xs">
        {options.length === 0 ? (
          <li className="text-ink-subtle">Sem adicionais ou opções.</li>
        ) : (
          options.map((o) => (
            <li key={o.id} className="flex items-center justify-between rounded border border-line px-2.5 py-1.5">
              <span>
                <strong>{o.name}</strong> ({o.type}) · +{formatCurrency(o.priceDelta)}
                {o.required ? ' · Obrigatório' : ''}
              </span>
              <button type="button" onClick={() => onDelete(o.id)} className="text-danger hover:opacity-80" aria-label="Remover opção">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))
        )}
      </ul>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Bacon extra" />
        <Select
          label="Tipo"
          value={type}
          onChange={(e) => setType(e.target.value)}
          options={[
            { value: 'ADDON', label: 'Adicional' },
            { value: 'CUSTOMIZATION', label: 'Customização' },
            { value: 'VARIATION_OPTION', label: 'Opção de variação' },
          ]}
        />
        <Input label="+ R$" type="number" step="0.01" value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} />
        <Input label="Máx. seleções" type="number" min={1} value={maxSelect} onChange={(e) => setMaxSelect(e.target.value)} />
      </div>
      <div className="flex items-center justify-between">
        <Switch label="Obrigatório" checked={required} onCheckedChange={setRequired} />
        <Button
          size="sm"
          onClick={() => {
            if (name.trim()) {
              onAdd({
                name: name.trim(),
                type,
                priceDelta: Number(priceDelta) || 0,
                required,
                minSelect: required ? 1 : 0,
                maxSelect: Math.max(1, Number(maxSelect) || 1),
              });
              setName('');
              setPriceDelta('0');
              setRequired(false);
            }
          }}
        >
          Adicionar opção
        </Button>
      </div>
    </div>
  );
}

function Row({ l, v, bold }: { l: string; v: string; bold?: boolean }) {
  return (
    <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}>
      <span className="text-ink-muted">{l}</span>
      <span>{v}</span>
    </div>
  );
}
