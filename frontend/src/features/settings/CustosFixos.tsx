'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Switch } from '@/components/ui/Switch';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';

type Recurrence = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
type Category = 'OPERATIONAL' | 'PURCHASE' | 'CARD_FEE' | 'LABOR' | 'TAX' | 'OTHER';

interface RecurringExpense { id: string; description: string; amount: string; category?: Category; recurrence?: Recurrence; dueDate?: string | null; active?: boolean; }

const RECURRENCE_LABEL: Record<Recurrence, string> = { DAILY: 'Diária', WEEKLY: 'Semanal', MONTHLY: 'Mensal', QUARTERLY: 'Trimestral', YEARLY: 'Anual' };
const CATEGORY_LABEL: Record<Category, string> = { OPERATIONAL: 'Operacional', PURCHASE: 'Compra', CARD_FEE: 'Taxa de cartão', LABOR: 'Mão de obra', TAX: 'Impostos', OTHER: 'Outros' };

const EMPTY = { description: '', amount: '', category: 'OPERATIONAL' as Category, recurrence: 'MONTHLY' as Recurrence, dueDate: '', active: true };

export function CustosFixos() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('expenses.manage');
  const { data, isLoading, isError } = useQuery({ queryKey: ['recurring-expenses'], queryFn: () => api.get<RecurringExpense[]>('/recurring-expenses') });
  const [form, setForm] = useState(EMPTY); const [editingId, setEditingId] = useState<string | null>(null); const [validationError, setValidationError] = useState<string | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['recurring-expenses'] });
  const amountNum = () => { const n = Number(form.amount.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };

  const payload = () => ({ description: form.description.trim(), amount: amountNum(), category: form.category, recurrence: form.recurrence, dueDate: form.dueDate || null, active: form.active });

  const validate = (): boolean => { if (!form.description.trim()) { setValidationError('Descrição é obrigatória.'); return false; } const a = amountNum(); if (!Number.isFinite(a) || a < 0) { setValidationError('Valor inválido.'); return false; } setValidationError(null); return true; };

  const createMutation = useMutation({ mutationFn: () => api.post('/recurring-expenses', payload()), onSuccess: () => { success('Custo fixo adicionado'); setForm(EMPTY); invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao adicionar') });
  const updateMutation = useMutation({ mutationFn: (id: string) => api.patch(`/recurring-expenses/${id}`, payload()), onSuccess: () => { success('Custo fixo atualizado'); setForm(EMPTY); setEditingId(null); invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao atualizar') });
  const toggleMutation = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch(`/recurring-expenses/${id}`, { active }), onSuccess: invalidate, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const deleteMutation = useMutation({ mutationFn: (id: string) => api.delete(`/recurring-expenses/${id}`), onSuccess: () => { success('Custo removido; histórico preservado.'); invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao remover') });
  const generateMutation = useMutation({ mutationFn: () => api.post('/recurring-expenses/generate', {}), onSuccess: () => { success('Custos pendentes gerados (sem duplicação).'); invalidate(); qc.invalidateQueries({ queryKey: ['reports'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao gerar') });

  const rows = data ?? [];

  const startEdit = (r: RecurringExpense) => { setEditingId(r.id); setForm({ description: r.description, amount: r.amount, category: r.category ?? 'OPERATIONAL', recurrence: r.recurrence ?? 'MONTHLY', dueDate: r.dueDate ? new Date(r.dueDate).toISOString().slice(0, 10) : '', active: r.active !== false }); };

  const onSubmit = (e: React.FormEvent) => { e.preventDefault(); if (!validate()) return; if (editingId) updateMutation.mutate(editingId); else createMutation.mutate(); };

  return <div className="space-y-4">
    {validationError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
    <Card title={editingId ? 'Editar custo fixo' : 'Novo custo fixo'}>
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2"><Input label="Descrição" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} disabled={!canManage} /><Input label="Valor (R$)" type="number" step="0.01" min={0} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} disabled={!canManage} /></div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select label="Categoria" value={form.category} disabled={!canManage} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as Category }))} options={Object.entries(CATEGORY_LABEL).map(([value, label]) => ({ value, label }))} />
          <Select label="Recorrência" value={form.recurrence} disabled={!canManage} onChange={(e) => setForm((f) => ({ ...f, recurrence: e.target.value as Recurrence }))} options={Object.entries(RECURRENCE_LABEL).map(([value, label]) => ({ value, label }))} />
          <Input label="Vencimento / data inicial" type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} disabled={!canManage} />
        </div>
        <div className="flex items-center justify-between"><Switch label="Ativo" checked={form.active} onCheckedChange={(v) => setForm((f) => ({ ...f, active: v }))} disabled={!canManage} /><div className="flex gap-2">{editingId && <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Cancelar</Button>}<Button type="submit" loading={createMutation.isPending || updateMutation.isPending} disabled={!canManage}>{editingId ? 'Salvar' : '+ Adicionar'}</Button></div></div>
      </form>
    </Card>

    {isLoading ? <LoadingState /> : isError ? <ErrorState /> : rows.length === 0 ? <EmptyState title="Sem custos fixos" description="Cadastre aluguel, energia, internet e outras despesas recorrentes." /> : <Card title="Custos recorrentes">
      <ul className="space-y-2">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-3 py-2 text-sm"><div className="min-w-0"><p className="truncate font-medium">{r.description} <Badge tone={r.active === false ? 'neutral' : 'success'}>{r.active === false ? 'Inativo' : 'Ativo'}</Badge></p><p className="text-xs text-ink-muted">{CATEGORY_LABEL[r.category ?? 'OPERATIONAL']} · {RECURRENCE_LABEL[r.recurrence ?? 'MONTHLY']}{r.dueDate ? ` · vence ${new Date(r.dueDate).toISOString().slice(0, 10)}` : ''}</p></div><span className="font-medium">{formatCurrency(r.amount)}</span><div className="flex items-center gap-1"><Switch checked={r.active !== false} onCheckedChange={(v) => toggleMutation.mutate({ id: r.id, active: v })} disabled={!canManage} />{canManage && <><Button type="button" variant="ghost" size="sm" onClick={() => startEdit(r)}>Editar</Button><Button type="button" variant="ghost" size="sm" onClick={() => deleteMutation.mutate(r.id)}>Remover</Button></>}</div></li>)}</ul>
      {canManage && <div className="mt-3 flex justify-end"><Button type="button" variant="outline" size="sm" loading={generateMutation.isPending} onClick={() => generateMutation.mutate()}>Gerar pendentes</Button></div>}
    </Card>}
  </div>;
}
