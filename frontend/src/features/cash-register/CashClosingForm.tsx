'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

const METHOD_PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
const STATUS_PT: Record<string, string> = { DRAFT: 'Rascunho', PENDING: 'Aguardando confirmação', CONFIRMED: 'Confirmado', IN_PREPARATION: 'Em preparo', READY: 'Pronto', OUT_FOR_DELIVERY: 'Saiu para entrega' };
interface Receipts { byMethod: { method: string; gross: string; fee: string; net: string; count: number }[]; totals: { gross: string; fee: string; net: string }; }
interface PendingOrder { id: string; orderNumber: string; status: string; paymentStatus: string; total: string; customer?: { name: string } | null; }

export function CashClosingForm({ sessionId }: { sessionId: string }) {
  const [actual, setActual] = useState('');
  const [busy, setBusy] = useState(false);
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalDescription, setWithdrawalDescription] = useState('Sangria');
  const [withdrawalBusy, setWithdrawalBusy] = useState(false);
  const [closed, setClosed] = useState<Receipts | null>(null);
  const [reconciliation, setReconciliation] = useState<{ expectedClosingBalance: string; actualClosingBalance: string; difference: string } | null>(null);
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[]>([]);
  const [confirmPendingOpen, setConfirmPendingOpen] = useState(false);
  const qc = useQueryClient();
  const { success, error } = useToast();
  const { data: receipts } = useQuery({ queryKey: ['cash-summary', sessionId], enabled: !!sessionId, queryFn: () => api.get<Receipts>(`/cash-register/${sessionId}/summary`) });
  const { data: dailyReceipts } = useQuery({ queryKey: ['cash-today-summary'], queryFn: () => api.get<Receipts>('/cash-register/today/summary'), refetchInterval: 30000 });

  const registerWithdrawal = async () => {
    if (!withdrawalAmount.trim() || Number(withdrawalAmount) <= 0 || !withdrawalDescription.trim()) return;
    setWithdrawalBusy(true);
    try {
      await api.post(`/cash-register/${sessionId}/movement`, { type: 'WITHDRAWAL', amount: Number(withdrawalAmount.replace(',', '.')), description: withdrawalDescription.trim() });
      success('Sangria registrada');
      setWithdrawalAmount('');
      qc.invalidateQueries({ queryKey: ['cash-summary', sessionId] });
    } catch (e) {
      error(e instanceof Error ? e.message : 'Não foi possível registrar a sangria');
    } finally {
      setWithdrawalBusy(false);
    }
  };

  const postClose = async (confirmWithOpenOrders: boolean) => {
    const r = await api.post<{ reconciliation: { expectedClosingBalance: string; actualClosingBalance: string; difference: string }; receipts?: Receipts }>(
      `/cash-register/${sessionId}/close`,
      { actualClosingBalance: Number(actual.replace(',', '.')), confirmWithOpenOrders },
    );
    if (r.receipts) setClosed(r.receipts);
    if (r.reconciliation) setReconciliation(r.reconciliation);
    setConfirmPendingOpen(false);
    success(`Caixa fechado. Diferença: ${r.reconciliation?.difference ?? '0.00'}`);
    qc.invalidateQueries({ queryKey: ['cash-current'] });
  };

  const submit = async () => {
    setBusy(true);
    try {
      const pending = await api.get<PendingOrder[]>(`/cash-register/${sessionId}/open-orders`);
      if (pending.length > 0) {
        setPendingOrders(pending);
        setConfirmPendingOpen(true);
        return;
      }
      await postClose(false);
    } catch (e) {
      error(e instanceof Error ? e.message : 'Não foi possível verificar os pedidos em aberto');
    } finally {
      setBusy(false);
    }
  };

  const confirmCloseWithPending = async () => {
    setBusy(true);
    try {
      await postClose(true);
    } catch (e) {
      error(e instanceof Error ? e.message : 'Não foi possível fechar o caixa');
    } finally {
      setBusy(false);
    }
  };

  return <div className="space-y-3">
    <ReceiptsSummary data={dailyReceipts ?? closed ?? receipts} />
    {!reconciliation && <div className="rounded-lg border border-line p-3 space-y-2"><p className="text-sm font-semibold">Registrar sangria</p><p className="text-xs text-ink-muted">Retirada de dinheiro do caixa. O valor será descontado do saldo esperado no fechamento.</p><div className="grid gap-2 sm:grid-cols-2"><Input label="Valor da sangria (R$)" type="number" min="0.01" step="0.01" value={withdrawalAmount} onChange={e=>setWithdrawalAmount(e.target.value)} /><Input label="Motivo" value={withdrawalDescription} onChange={e=>setWithdrawalDescription(e.target.value)} /></div><Button size="sm" variant="outline" loading={withdrawalBusy} disabled={Number(withdrawalAmount)<=0 || !withdrawalDescription.trim()} onClick={registerWithdrawal}>Registrar sangria</Button></div>}
    {reconciliation && <div className="rounded-lg border border-line bg-surface-muted p-3 text-sm"><p className="mb-2 font-semibold">Conferência final</p><div className="flex justify-between"><span>Saldo esperado</span><strong>{formatCurrency(reconciliation.expectedClosingBalance)}</strong></div><div className="flex justify-between"><span>Valor contado</span><strong>{formatCurrency(reconciliation.actualClosingBalance)}</strong></div><div className="mt-2 flex justify-between border-t border-line pt-2"><span>Diferença</span><strong className={Number(reconciliation.difference) === 0 ? 'text-success' : 'text-danger'}>{formatCurrency(reconciliation.difference)}</strong></div></div>}
    {!reconciliation && <><Input label="Valor contado em dinheiro (R$)" type="number" min="0" step="0.01" value={actual} onChange={(e) => setActual(e.target.value)} /><Button className="w-full" variant="danger" loading={busy} disabled={!actual.trim() || Number(actual) < 0} onClick={submit}>Confirmar fechamento</Button></>}
    <Modal open={confirmPendingOpen} onClose={() => setConfirmPendingOpen(false)} title="Pedidos ainda em aberto" className="max-w-xl"
      footer={<><Button variant="outline" disabled={busy} onClick={() => setConfirmPendingOpen(false)}>Voltar e revisar</Button><Button variant="danger" loading={busy} onClick={confirmCloseWithPending}>Fechar mesmo assim</Button></>}>
      <div className="space-y-3">
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><p>Existem {pendingOrders.length} pedido(s) em aberto vinculados a este caixa. Deseja prosseguir com o fechamento?</p></div>
        <div className="max-h-60 space-y-2 overflow-y-auto">
          {pendingOrders.map((order) => <div key={order.id} className="flex items-center justify-between gap-3 rounded-md border border-line p-2 text-sm"><div className="min-w-0"><p className="font-medium">#{order.orderNumber} · {order.customer?.name ?? 'Balcão'}</p><p className="text-xs text-ink-muted">{STATUS_PT[order.status] ?? order.status} · {order.paymentStatus === 'PAID' ? 'Pago' : order.paymentStatus === 'PARTIALLY_PAID' ? 'Pagamento parcial' : 'Pagamento pendente'}</p></div><strong className="shrink-0">{formatCurrency(order.total)}</strong></div>)}
        </div>
      </div>
    </Modal>
  </div>;
}

function ReceiptsSummary({ data }: { data?: Receipts }) {
  if (!data) return null;
  const rows = data.byMethod ?? [];
  return <div className="rounded-md border border-line p-3 text-sm">
    <p className="mb-2 text-xs font-semibold uppercase text-ink-muted">Recebimentos de hoje</p>
    {rows.length === 0 ? <p className="text-xs text-ink-subtle">Sem recebimentos.</p> : <table className="w-full text-xs"><thead><tr className="text-[10px] text-ink-muted"><th className="text-left font-medium">Forma</th><th className="text-center font-medium">Qtd.</th><th className="text-right font-medium">Bruto</th><th className="text-right font-medium">Taxa</th><th className="text-right font-medium">Líquido</th></tr></thead><tbody className="divide-y divide-line">
      {rows.map((r) => <tr key={r.method}><td className="py-1">{METHOD_PT[r.method] ?? r.method}</td><td className="py-1 text-center text-ink-subtle">{r.count}</td><td className="py-1 text-right">{formatCurrency(r.gross)}</td><td className="py-1 text-right text-ink-muted">{formatCurrency(r.fee)}</td><td className="py-1 text-right text-ink-muted">{formatCurrency(r.net)}</td></tr>)}
      <tr className="font-semibold"><td className="py-1">Total</td><td /><td className="py-1 text-right">{formatCurrency(data.totals?.gross ?? 0)}</td><td className="py-1 text-right">{formatCurrency(data.totals?.fee ?? 0)}</td><td className="py-1 text-right">{formatCurrency(data.totals?.net ?? 0)}</td></tr>
    </tbody></table>}
    <p className="mt-1 text-[10px] text-ink-subtle">Bruto · líquido. Só Dinheiro afeta o caixa físico; PIX/cartão são recebimentos eletrônicos.</p>
  </div>;
}
