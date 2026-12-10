'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { DataTable } from '@/components/ui/DataTable';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
interface Category { id: string; name: string; color?: string | null; active: boolean; }
export function CategoriesTab() {
  const qc = useQueryClient(); const { success, error } = useToast();
  const [editing, setEditing] = useState<Category | null>(null); const [name, setName] = useState(''); const [color, setColor] = useState('#64748b'); const [open, setOpen] = useState(false);
  const { data = [], isLoading, isError } = useQuery({ queryKey: ['categories'], queryFn: () => api.get<Category[]>('/categories') });
  const save = useMutation({ mutationFn: () => editing ? api.patch('/categories/' + editing.id, { name: name.trim(), color }) : api.post('/categories', { name: name.trim(), color }), onSuccess: () => { success('Categoria salva'); qc.invalidateQueries({ queryKey: ['categories'] }); qc.invalidateQueries({ queryKey: ['products'] }); setOpen(false); setEditing(null); setName(''); }, onError: e => error(e instanceof Error ? e.message : 'Erro ao salvar categoria') });
  const remove = useMutation({ mutationFn: (id: string) => api.delete('/categories/' + id), onSuccess: () => { success('Categoria removida'); qc.invalidateQueries({ queryKey: ['categories'] }); qc.invalidateQueries({ queryKey: ['products'] }); }, onError: e => error(e instanceof Error ? e.message : 'Erro ao remover categoria') });
  const start = (item?: Category) => { setEditing(item ?? null); setName(item?.name ?? ''); setColor(item?.color ?? '#64748b'); setOpen(true); };
  return <>
    <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Categorias</h2><p className="text-xs text-ink-muted">Organize produtos e insumos por categoria.</p></div><Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => start()}>Nova categoria</Button></div>
    <Card>{isLoading ? <LoadingState /> : isError ? <ErrorState /> : !data.length ? <EmptyState title="Nenhuma categoria cadastrada" description="Crie categorias para classificar seus produtos e insumos." /> : <DataTable rowKey={c => c.id} data={data} columns={[
      { key: 'name', header: 'Categoria', render: c => <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color ?? '#64748b' }} />{c.name}</span> },
      { key: 'active', header: 'Status', render: c => c.active ? 'Ativa' : 'Inativa' },
      { key: 'actions', header: 'Ações', render: c => <div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => start(c)}><Pencil className="h-4 w-4" /></Button><Button size="sm" variant="danger" onClick={() => remove.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button></div> },
    ]} />}</Card>
    <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Editar categoria' : 'Nova categoria'} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button><Button loading={save.isPending} disabled={!name.trim()} onClick={() => save.mutate()}>Salvar</Button></>}>
      <div className="space-y-3"><Input label="Nome" value={name} onChange={e => setName(e.target.value)} /><Input label="Cor" type="color" value={color} onChange={e => setColor(e.target.value)} /></div>
    </Modal>
  </>;
}