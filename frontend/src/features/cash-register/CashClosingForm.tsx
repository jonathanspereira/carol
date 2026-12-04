'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';

export function CashClosingForm({ sessionId }: { sessionId: string }) {
  const [actual, setActual] = useState(''); const [busy, setBusy] = useState(false); const qc = useQueryClient(); const { success, error } = useToast();
  const submit = async () => { setBusy(true); try { const r = await api.post<{ reconciliation: { difference: string } }>(`/cash-register/${sessionId}/close`, { actualClosingBalance: Number(actual.replace(',', '.')) }); success(`Caixa fechado. Diferença: ${r.reconciliation?.difference ?? '0.00'}`); qc.invalidateQueries({ queryKey: ['cash-current'] }); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } finally { setBusy(false); } };
  return <div className="space-y-3"><Input label="Valor contado (R$)" type="number" step="0.01" value={actual} onChange={(e) => setActual(e.target.value)} /><Button className="w-full" variant="danger" loading={busy} onClick={submit}>Fechar caixa</Button></div>;
}
