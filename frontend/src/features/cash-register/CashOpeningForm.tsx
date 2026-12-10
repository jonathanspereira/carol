'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface DailyReceipts { byMethod: { method: string; gross: string; fee: string; net: string; count: number }[]; totals: { gross: string; fee: string; net: string }; }
const METHOD_LABEL: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };

export function CashOpeningForm() {
  const [openingBalance, setOpeningBalance] = useState('0');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const { success, error } = useToast();
  const { data: receipts } = useQuery({ queryKey: ['cash-today-summary'], queryFn: () => api.get<DailyReceipts>('/cash-register/today/summary'), refetchInterval: 30000 });
  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/cash-register/open', { openingBalance: Number(openingBalance.replace(',', '.')) });
      success('Caixa aberto');
      qc.invalidateQueries({ queryKey: ['cash-current'] });
    } catch (e) {
      error(e instanceof Error ? e.message : 'Erro');
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-3">
    <div className="rounded-md border border-line p-3 text-sm">
      <p className="mb-2 text-xs font-semibold uppercase text-ink-muted">Recebimentos de hoje</p>
      {!receipts ? <p className="text-xs text-ink-subtle">Carregando recebimentos...</p> : receipts.byMethod.length === 0 ? <p className="text-xs text-ink-subtle">Nenhum recebimento registrado hoje.</p> : <div className="space-y-2">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 text-[10px] font-semibold text-ink-muted"><span>Forma</span><span>Qtd.</span><span>Bruto</span><span>Líquido</span></div>
        {receipts.byMethod.map(row => <div key={row.method} className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-t border-line pt-2 text-xs"><span>{METHOD_LABEL[row.method] ?? row.method}</span><span>{row.count}</span><span>{formatCurrency(row.gross)}</span><span>{formatCurrency(row.net)}</span></div>)}
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-2 border-t border-line pt-2 text-xs font-semibold"><span>Total</span><span>{receipts.byMethod.reduce((sum,row)=>sum+row.count,0)}</span><span>{formatCurrency(receipts.totals.gross)}</span><span>{formatCurrency(receipts.totals.net)}</span></div>
        <p className="text-[10px] text-ink-subtle">Taxas de cartão: {formatCurrency(receipts.totals.fee)}. Os valores incluem os recebimentos registrados hoje.</p>
      </div>}
    </div>
    <Input label="Saldo inicial (R$)" type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} />
    <Button className="w-full" loading={busy} onClick={submit}>Abrir caixa</Button>
  </div>;
}
