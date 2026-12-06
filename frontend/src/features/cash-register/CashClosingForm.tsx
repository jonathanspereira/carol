'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

const METHOD_PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
interface Receipts { byMethod: { method: string; gross: string; fee: string; net: string; count: number }[]; totals: { gross: string; fee: string; net: string }; }

export function CashClosingForm({ sessionId }: { sessionId: string }) {
  const [actual, setActual] = useState(''); const [busy, setBusy] = useState(false); const [closed, setClosed] = useState<Receipts | null>(null);
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: receipts } = useQuery({ queryKey: ['cash-summary', sessionId], enabled: !!sessionId, queryFn: () => api.get<Receipts>(`/cash-register/${sessionId}/summary`) });

  const submit = async () => { setBusy(true); try { const r = await api.post<{ reconciliation: { difference: string }; receipts?: Receipts }>(`/cash-register/${sessionId}/close`, { actualClosingBalance: Number(actual.replace(',', '.')) }); if (r.receipts) setClosed(r.receipts); success(`Caixa fechado. Diferença: ${r.reconciliation?.difference ?? '0.00'}`); qc.invalidateQueries({ queryKey: ['cash-current'] }); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } finally { setBusy(false); } };

  return <div className="space-y-3">
    <ReceiptsSummary data={closed ?? receipts} />
    <Input label="Valor contado (R$)" type="number" step="0.01" value={actual} onChange={(e) => setActual(e.target.value)} />
    <Button className="w-full" variant="danger" loading={busy} onClick={submit}>Fechar caixa</Button>
  </div>;
}

/** Resumo de recebimentos com suas formas de pagamento. */
function ReceiptsSummary({ data }: { data?: Receipts }) {
  if (!data) return null; const rows = data.byMethod ?? [];
  return <div className="rounded-md border border-line p-3 text-sm">
    <p className="mb-2 text-xs font-semibold uppercase text-ink-muted">Resumo de recebimentos</p>
    {rows.length === 0 ? <p className="text-xs text-ink-subtle">Sem recebimentos.</p> : <table className="w-full text-xs"><tbody className="divide-y divide-line">
      {rows.map((r) => <tr key={r.method}><td className="py-1">{METHOD_PT[r.method] ?? r.method}</td><td className="py-1 text-center text-ink-subtle">{r.count}</td><td className="py-1 text-right">{formatCurrency(r.gross)}</td><td className="py-1 text-right text-ink-muted">{formatCurrency(r.net)}</td></tr>)}
      <tr className="font-semibold"><td className="py-1">Total</td><td /><td className="py-1 text-right">{formatCurrency(data.totals?.gross ?? 0)}</td><td className="py-1 text-right">{formatCurrency(data.totals?.net ?? 0)}</td></tr>
    </tbody></table>}
    <p className="mt-1 text-[10px] text-ink-subtle">Bruto · líquido. Só Dinheiro afeta o caixa físico; PIX/cartão são recebimentos eletrônicos.</p>
  </div>;
}
