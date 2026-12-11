'use client';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
interface Category { id: string; name: string; color?: string | null; active: boolean; sortOrder: number; }
type CategoryType = 'PRODUCT' | 'INGREDIENT';
export function CategoriesTab() {
  const qc = useQueryClient(); const { success, error } = useToast();
  const [type, setType] = useState<CategoryType>('PRODUCT');
  const [editing, setEditing] = useState<Category | null>(null); const [name, setName] = useState(''); const [color, setColor] = useState('#64748b'); const [open, setOpen] = useState(false);
  const { data = [], isLoading, isError } = useQuery({ queryKey: ['categories', type], queryFn: () => api.get<Category[]>(`/categories?type=${type}`) });
  const sorted = useMemo(() => [...data].sort((a,b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)), [data]);
  const invalidate = () => { qc.invalidateQueries({ queryKey: ['categories'] }); qc.invalidateQueries({ queryKey: ['products'] }); qc.invalidateQueries({ queryKey: ['ingredients'] }); };
  const save = useMutation({ mutationFn: () => editing ? api.patch('/categories/' + editing.id, { name: name.trim(), color }) : api.post('/categories', { name: name.trim(), color, type }), onSuccess: () => { success('Categoria salva'); invalidate(); setOpen(false); setEditing(null); setName(''); }, onError: e => error(e instanceof Error ? e.message : 'Erro ao salvar categoria') });
  const remove = useMutation({ mutationFn: (id: string) => api.delete('/categories/' + id), onSuccess: () => { success('Categoria removida'); invalidate(); }, onError: e => error(e instanceof Error ? e.message : 'Erro ao remover categoria') });
  const reorder = useMutation({ mutationFn: (categoryIds: string[]) => api.patch('/categories/reorder', { categoryIds, type }), onSuccess: () => { success('Ordem atualizada'); invalidate(); }, onError: e => error(e instanceof Error ? e.message : 'Erro ao organizar categorias') });
  const start = (item?: Category) => { setEditing(item ?? null); setName(item?.name ?? ''); setColor(item?.color ?? '#64748b'); setOpen(true); };
  const move = (index: number, delta: number) => { const next = [...sorted]; const target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; reorder.mutate(next.map(item => item.id)); };
  return <>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Categorias</h2><p className="text-xs text-ink-muted">Categorias de produtos e insumos são independentes. A ordem dos produtos define a sequência no cardápio.</p></div><Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => start()}>Nova categoria</Button></div>
    <div className="mb-3 flex gap-2"><Button size="sm" variant={type === 'PRODUCT' ? 'primary' : 'outline'} onClick={() => setType('PRODUCT')}>Produtos</Button><Button size="sm" variant={type === 'INGREDIENT' ? 'primary' : 'outline'} onClick={() => setType('INGREDIENT')}>Insumos</Button></div>
    <Card>{isLoading ? <LoadingState /> : isError ? <ErrorState /> : !sorted.length ? <EmptyState title="Nenhuma categoria cadastrada" description={type === 'PRODUCT' ? 'Crie categorias para organizar os produtos no cardápio.' : 'Crie categorias para classificar os insumos.'} /> : <DataTable rowKey={c => c.id} data={sorted} columns={[
      { key: 'order', header: 'Ordem', render: c => { const index = sorted.findIndex(item => item.id === c.id); return <div className="flex items-center gap-1"><Button size="sm" variant="outline" disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} aria-label="Mover para cima"><ArrowUp className="h-4 w-4" /></Button><Button size="sm" variant="outline" disabled={index === sorted.length - 1 || reorder.isPending} onClick={() => move(index, 1)} aria-label="Mover para baixo"><ArrowDown className="h-4 w-4" /></Button><span className="ml-1 text-xs text-ink-muted">{index + 1}</span></div>; } },
      { key: 'name', header: 'Categoria', render: c => <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color ?? '#64748b' }} />{c.name}</span> },
      { key: 'active', header: 'Status', render: c => c.active ? 'Ativa' : 'Inativa' },
      { key: 'actions', header: 'Ações', render: c => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => start(c)}><Pencil className="h-4 w-4" /></Button><Button size="sm" variant="danger" onClick={() => remove.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button></div> },
    ]} />}</Card>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Editar categoria' : `Nova categoria de ${type === 'PRODUCT' ? 'produto' : 'insumo'}`} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}>Salvar</Button></>}>
      <div className="space-y-3"><Input label="Nome" value={name} onChange={e => setName(e.target.value)} /><Input label="Cor" type="color" value={color} onChange={e => setColor(e.target.value)} /></div>
    </Modal>
  </>;
}
