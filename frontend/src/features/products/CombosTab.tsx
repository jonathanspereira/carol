'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Switch } from '@/components/ui/Switch';
import { Select } from '@/components/ui/Select';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { RequirePermission } from '@/components/shared/RequirePermission';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface ComboItemRow {
  productId: string;
  quantity: number;
  optional: boolean;
  priceDelta?: number;
  product?: { id: string; name: string };
}
interface Combo {
  id: string;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  comboPrice?: string | null;
  discountPercent?: string;
  channelPrices?: Record<string, number | string> | null;
  anchorProductId?: string | null;
  choiceGroups?: Array<{ id: string; name: string; required: boolean; minSelect: number; maxSelect: number; productIds: string[] }>;
  active: boolean;
  items?: ComboItemRow[];
}
interface Product {
  id: string;
  name: string;
  salePrice: string;
  categoryId?: string | null;
  active?: boolean;
}
interface ProductCategory { id: string; name: string; }

export function CombosTab() {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [comboPrice, setComboPrice] = useState('');
  const [discountPercent, setDiscountPercent] = useState('0');
  const [channelPrices, setChannelPrices] = useState<Record<string, string>>({ DELIVERY: '', PICKUP: '', IFOOD: '', FOOD_99: '', KEETA: '' });
  const [active, setActive] = useState(true);
  const [items, setItems] = useState<ComboItemRow[]>([]);
  const [anchorProductId, setAnchorProductId] = useState('');
  const [choiceGroups, setChoiceGroups] = useState<Array<{ id: string; name: string; required: boolean; minSelect: number; maxSelect: number; productIds: string[] }>>([]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['combos'],
    queryFn: () => api.get<Combo[] | { data: Combo[] }>('/combos').then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    enabled: open,
    queryFn: () =>
      api.get<{ data: Product[] } | Product[]>('/products?pageSize=100').then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const { data: productCategories = [] } = useQuery({
    queryKey: ['categories', 'PRODUCT'],
    enabled: open,
    queryFn: () => api.get<ProductCategory[]>('/categories?type=PRODUCT'),
  });
  const beverageCategoryIds = productCategories
    .filter((category) => /bebida|refrigerante/i.test(category.name))
    .map((category) => category.id);
  const beverageProducts = products.filter(
    (product) => product.active !== false && !!product.categoryId && beverageCategoryIds.includes(product.categoryId),
  );

  const saveCombo = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        imageUrl: imageUrl.trim() || null,
        comboPrice: comboPrice.trim() ? Number(comboPrice) : null,
        discountPercent: Number(discountPercent) || 0,
        channelPrices: Object.fromEntries(Object.entries(channelPrices).map(([key, value]) => [key, value.trim() ? Number(value) : null])),
        anchorProductId: anchorProductId || null,
        choiceGroups,
        active,
        items: items.filter((i) => i.productId).map((i) => ({ productId: i.productId, quantity: Number(i.quantity) || 1, optional: !!i.optional, priceDelta: Number(i.priceDelta) || 0 })),
      };
      return editingId ? api.put(`/combos/${editingId}`, payload) : api.post('/combos', payload);
    },
    onSuccess: () => {
      success('Combo salvo!');
      qc.invalidateQueries({ queryKey: ['combos'] });
      setOpen(false);
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar combo'),
  });

  const openNew = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setComboPrice('');
    setDiscountPercent('0');
    setChannelPrices({ DELIVERY: '', PICKUP: '', IFOOD: '', FOOD_99: '', KEETA: '' });
    setActive(true);
    setAnchorProductId('');
    setChoiceGroups([]);
    setItems([{ productId: '', quantity: 1, optional: false, priceDelta: 0 }]);
    setOpen(true);
  };

  const openEdit = (c: Combo) => {
    setEditingId(c.id);
    setName(c.name);
    setDescription(c.description ?? '');
    setImageUrl(c.imageUrl ?? '');
    setComboPrice(c.comboPrice ?? '');
    setDiscountPercent(String(c.discountPercent ?? '0'));
    setChannelPrices(Object.fromEntries(['DELIVERY','PICKUP','IFOOD','FOOD_99','KEETA'].map((key) => [key, c.channelPrices?.[key] == null ? '' : String(c.channelPrices[key])] )));
    setActive(c.active);
    setAnchorProductId(c.anchorProductId ?? '');
    setChoiceGroups(c.choiceGroups ?? []);
    setItems(
      (c.items ?? []).map((i) => ({
        productId: i.productId,
        quantity: Number(i.quantity) || 1,
        optional: !!i.optional,
        priceDelta: Number(i.priceDelta) || 0,
      })),
    );
    setOpen(true);
  };

  const rows = data ?? [];
  return (
    <>
      <div className="mb-3 flex justify-end">
        <RequirePermission permission="combos.manage">
          <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={openNew}>
            Novo combo
          </Button>
        </RequirePermission>
      </div>
      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState />
      ) : !rows.length ? (
        <EmptyState title="Nenhum combo" />
      ) : (
        <DataTable
          rowKey={(c) => c.id}
          data={rows}
          onRowClick={openEdit}
          columns={[
            { key: 'name', header: 'Combo' },
            { key: 'comboPrice', header: 'Preço', render: (c) => (c.comboPrice ? formatCurrency(c.comboPrice) : `${c.discountPercent ?? 0}% desc.`) },
            { key: 'items', header: 'Itens', render: (c) => c.items?.length ?? 0 },
            { key: 'active', header: 'Status', render: (c) => (c.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge>) },
          ]}
        />
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editingId ? `Editar combo · ${name}` : 'Novo combo'}
        className="max-w-2xl"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button loading={saveCombo.isPending} onClick={() => saveCombo.mutate()} disabled={!name.trim() || !anchorProductId || !items.some((i) => i.productId)}>
              Salvar combo
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Nome do combo" value={name} onChange={(e) => setName(e.target.value)} />
            <Input label="Preço fixo (R$, opcional)" type="number" step="0.01" value={comboPrice} onChange={(e) => setComboPrice(e.target.value)} />
            <Input label="Desconto (% se sem preço fixo)" type="number" step="0.01" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
            <Input label="URL da imagem" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
            <div className="sm:col-span-2">
              <Textarea label="Descrição" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </div>
          <Switch label="Combo ativo no cardápio" checked={active} onCheckedChange={setActive} />
          <div className="rounded-md border border-line p-3"><p className="mb-2 text-sm font-semibold">Preços por canal</p><div className="grid gap-2 sm:grid-cols-2">{[{key:"DELIVERY",label:"Entrega"},{key:"PICKUP",label:"Retirada"},{key:"IFOOD",label:"iFood"},{key:"FOOD_99",label:"99Food"},{key:"KEETA",label:"Keeta"}].map((channel) => <Input key={channel.key} label={channel.label + " (R$)"} type="number" min="0" step="0.01" value={channelPrices[channel.key] ?? ""} onChange={(e) => setChannelPrices((p) => ({ ...p, [channel.key]: e.target.value }))} />)}</div><p className="mt-2 text-xs text-ink-muted">Deixe em branco para usar o preço calculado do combo nesse canal.</p></div>

          <div className="space-y-3 rounded-lg border border-line p-3">
            <div><p className="text-sm font-semibold">Estrutura do combo</p><p className="text-xs text-ink-muted">A pizza fica fixa como item âncora do combo. Configure nos grupos apenas as bebidas que o cliente poderá escolher.</p></div>
            <Select label="Item âncora (principal)" value={anchorProductId} onChange={(e) => setAnchorProductId(e.target.value)} options={[{ value: '', label: 'Selecione a pizza fixa do combo...' }, ...items.filter((i) => !i.optional && i.productId).map((i) => ({ value: i.productId, label: products.find((p) => p.id === i.productId)?.name ?? i.productId }))]} />
            {choiceGroups.map((group, idx) => <div key={group.id} className="space-y-2 rounded-md border border-line bg-surface-subtle p-3">
              <div className="flex items-end gap-2"><div className="flex-1"><Input label={`Grupo ${idx + 1}`} value={group.name} onChange={(e) => setChoiceGroups((prev) => prev.map((g) => g.id === group.id ? { ...g, name: e.target.value } : g))} placeholder="Ex.: Escolha a bebida" /></div><Button size="sm" variant="outline" onClick={() => setChoiceGroups((prev) => prev.filter((g) => g.id !== group.id))}><Trash2 className="h-4 w-4" /></Button></div>
              <div className="grid grid-cols-3 gap-2"><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={group.required} onChange={(e) => setChoiceGroups((prev) => prev.map((g) => g.id === group.id ? { ...g, required: e.target.checked, minSelect: e.target.checked ? Math.max(1, g.minSelect) : 0 } : g))} />Obrigatório</label><Input label="Mínimo" type="number" min="0" value={group.minSelect} onChange={(e) => setChoiceGroups((prev) => prev.map((g) => g.id === group.id ? { ...g, minSelect: Number(e.target.value) } : g))} /><Input label="Máximo" type="number" min="1" value={group.maxSelect} onChange={(e) => setChoiceGroups((prev) => prev.map((g) => g.id === group.id ? { ...g, maxSelect: Number(e.target.value) } : g))} /></div>
              <p className="text-xs font-medium text-ink-muted">Opções disponíveis</p>
              <p className="text-xs text-ink-muted">A pizza permanece fixa no combo. Selecione somente as bebidas/refrigerantes que o cliente poderá escolher. Cadastre os produtos na categoria Bebidas ou Refrigerantes. Produtos ocultos não aparecem.</p>
              <div className="grid gap-1 sm:grid-cols-2">
                {beverageProducts.filter((p) => p.id !== anchorProductId).map((p) => (
                  <label key={p.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={group.productIds.includes(p.id)}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setChoiceGroups((prev) => prev.map((g) => g.id !== group.id ? g : {
                          ...g,
                          productIds: checked ? [...new Set([...g.productIds, p.id])] : g.productIds.filter((id) => id !== p.id),
                        }));
                        setItems((prev) => {
                          if (checked) return prev.some((it) => it.productId === p.id)
                            ? prev.map((it) => it.productId === p.id ? { ...it, optional: true } : it)
                            : [...prev, { productId: p.id, quantity: 1, optional: true, priceDelta: 0 }];
                          const usedElsewhere = choiceGroups.some((g) => g.id !== group.id && g.productIds.includes(p.id));
                          return usedElsewhere ? prev : prev.filter((it) => it.productId !== p.id || !it.optional);
                        });
                      }}
                    />
                    {p.name}
                  </label>
                ))}
              </div>
            </div>)}
            <Button size="sm" variant="outline" onClick={() => setChoiceGroups((prev) => [...prev, { id: `group-${Date.now()}`, name: '', required: true, minSelect: 1, maxSelect: 1, productIds: [] }])}>+ Adicionar grupo de escolha</Button>
          </div>
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-xs font-semibold uppercase text-ink-muted">Itens do combo</p>
            {items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_72px_100px_auto_auto] items-end gap-2">
                <Select
                  label="Produto"
                  value={it.productId}
                  onChange={(e) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x)))}
                  options={[{ value: '', label: 'Selecione...' }, ...products.map((p) => ({ value: p.id, label: `${p.name} (${formatCurrency(p.salePrice)})` }))]}
                />
                <Input
                  label="Qtd"
                  type="number"
                  min={1}
                  value={it.quantity}
                  onChange={(e) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x)))}
                />
                <Input label="Acréscimo (R$)" type="number" min="0" step="0.01" value={it.priceDelta ?? 0} onChange={(e) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, priceDelta: Number(e.target.value) } : x)))} />
                <label className="flex h-10 items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={it.optional}
                    onChange={(e) => setItems((arr) => arr.map((x, i) => (i === idx ? { ...x, optional: e.target.checked } : x)))}
                  />
                  Opcional
                </label>
                <Button size="sm" variant="outline" onClick={() => setItems((arr) => arr.filter((_, i) => i !== idx))} disabled={items.length === 1}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="outline" onClick={() => setItems((arr) => [...arr, { productId: '', quantity: 1, optional: false }])}>
              + Adicionar item
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
