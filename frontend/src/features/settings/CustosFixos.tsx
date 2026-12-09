'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useState } from 'react';

interface Expense { id: string; description: string; amount: string; category?: string; occurredAt?: string; }

export function CustosFixos() {
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data, isLoading, isError } = useQuery({ queryKey: ['fixed-expenses'], queryFn: () => api.get<Expense[]>('/financial/expenses').catch(() => [] as Expense[]) });
  const [desc, setDesc] = useState(''); const [amount, setAmount] = useState('');
  const add = useMutation({ mutationFn: () => api.post('/financial/expenses', { description: desc, amount: Number(amount.replace(',', '.')), category: 'OPERATIONAL' }), onSuccess: () => { success('Custo registrado'); setDesc(''); setAmount(''); qc.invalidateQueries({ queryKey: ['fixed-expenses'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const rows = data ?? [];
  return <div className="space-y-3">
    <div className="grid grid-cols-[1fr_120px_auto] items-end gap-2"><Input label="Descrição" value={desc} onChange={(e) => setDesc(e.target.value)} /><Input label="Valor (R$)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /><Button size="sm" loading={add.isPending} disabled={!desc || !amount} onClick={() => add.mutate()}>+ Adicionar</Button></div>
    {isLoading ? <LoadingState /> : isError ? <ErrorState /> : rows.length === 0 ? <EmptyState title="Sem custos fixos" /> : <ul className="space-y-1 text-sm">{rows.map((r) => <li key={r.id} className="flex justify-between rounded-md border border-line px-3 py-2"><span>{r.description}</span><span>{formatCurrency(r.amount)}</span></li>)}</ul>}
  </div>;
}
