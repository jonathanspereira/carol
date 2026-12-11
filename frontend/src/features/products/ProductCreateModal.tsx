'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';

interface Category { id: string; name: string; }
interface CreatedProduct { id: string; }

export function ProductCreateModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [salePrice, setSalePrice] = useState('0');
  const [active, setActive] = useState(true);
  const [available, setAvailable] = useState(true);
  const [busy, setBusy] = useState(false);
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'], enabled: open,
    queryFn: () => api.get<Category[]>('/categories?type=PRODUCT'),
  });

  const submit = async () => {
    if (!name.trim()) { error('Informe o nome do produto.'); return; }
    const price = Number(salePrice);
    if (!Number.isFinite(price) || price < 0) { error('Informe um preço válido.'); return; }
    setBusy(true);
    try {
      const created = await api.post<CreatedProduct>('/products', {
        name: name.trim(), description: description.trim() || null,
        imageUrl: imageUrl.trim() || null, categoryId: categoryId || null,
        salePrice: price, active, available,
      });
      await qc.invalidateQueries({ queryKey: ['products'] });
      success('Produto cadastrado. Complete a ficha técnica e a precificação.');
      setName(''); setDescription(''); setImageUrl(''); setCategoryId(''); setSalePrice('0');
      setActive(true); setAvailable(true);
      onClose();
      onCreated(created.id);
    } catch (e) { error(e instanceof Error ? e.message : 'Erro ao cadastrar produto'); }
    finally { setBusy(false); }
  };

  return <Modal open={open} onClose={onClose} title="Novo produto" className="max-w-2xl"
    footer={<><Button variant="outline" onClick={onClose}>Cancelar</Button><Button loading={busy} onClick={submit}>Cadastrar e configurar</Button></>}>
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nome do produto" value={name} onChange={(e) => setName(e.target.value)} />
        <Select label="Categoria" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} options={[{ value: '', label: 'Sem categoria' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
        <Input label="Preço base (R$)" type="number" min="0" step="0.01" value={salePrice} onChange={(e) => setSalePrice(e.target.value)} />
        <Input label="URL da foto" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
        <div className="sm:col-span-2"><Textarea label="Descrição para o cardápio" value={description} onChange={(e) => setDescription(e.target.value)} /></div>
      </div>
      <div className="flex flex-wrap gap-6"><Switch label="Produto ativo" checked={active} onCheckedChange={setActive} /><Switch label="Disponível para venda" checked={available} onCheckedChange={setAvailable} /></div>
      <p className="text-xs text-ink-muted">O identificador é gerado automaticamente pelo sistema. Depois do cadastro, você poderá configurar ficha técnica, insumos, perdas, custos e preços por canal.</p>
    </div>
  </Modal>;
}
