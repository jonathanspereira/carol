'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LockKeyhole, UnlockKeyhole, Clock3 } from 'lucide-react';
import { CashOpeningForm } from '@/features/cash-register/CashOpeningForm';
import { CashClosingForm } from '@/features/cash-register/CashClosingForm';
import { CashRegisterStatus } from '@/components/layout/CashRegisterStatus';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency } from '@/lib/format';

interface CashCurrent {
  status: 'CASH_OPEN' | 'CASH_CLOSED';
  session?: { id: string; openingBalance: string; openedAt?: string; operatorId?: string };
}

export default function CashRegisterPage() {
  const [actionOpen, setActionOpen] = useState(false);
  const [actionMode, setActionMode] = useState<'open' | 'close'>('open');
  const [closingSessionId, setClosingSessionId] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['cash-current'], queryFn: () => api.get<CashCurrent>('/cash-register/current'), refetchInterval: 30000 });
  const opened = data?.status === 'CASH_OPEN';
  const session = data?.session;
  return <PageContainer>
    <PageHeader title="Caixa" description="Acompanhe a sessão, confira os recebimentos e registre abertura ou fechamento." action={<CashRegisterStatus />} />
    <Card>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className={opened ? 'rounded-xl bg-green-50 p-3 text-green-700' : 'rounded-xl bg-red-50 p-3 text-red-700'}>
            {opened ? <UnlockKeyhole className="h-6 w-6" /> : <LockKeyhole className="h-6 w-6" />}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Situação atual</p>
            <p className="text-xl font-bold">{isLoading ? 'Consultando caixa...' : opened ? 'Caixa aberto' : 'Caixa fechado'}</p>
            <p className="text-sm text-ink-muted">{opened ? 'A sessão está recebendo movimentações.' : 'Abra o caixa para iniciar uma nova sessão.'}</p>
          </div>
        </div>
        <Button onClick={() => { setActionMode(opened ? 'close' : 'open'); setClosingSessionId(session?.id ?? ''); setActionOpen(true); }} disabled={isLoading}>{opened ? 'Conferir e fechar caixa' : 'Abrir caixa'}</Button>
      </div>
      {opened && session && <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-ink-muted">Saldo inicial</p><p className="mt-1 text-lg font-semibold">{formatCurrency(session.openingBalance)}</p></div>
        <div className="rounded-lg bg-surface-muted p-3"><p className="text-xs text-ink-muted">Abertura</p><p className="mt-1 flex items-center gap-2 text-sm font-semibold"><Clock3 className="h-4 w-4" />{session.openedAt ? new Date(session.openedAt).toLocaleString('pt-BR') : 'Sessão em andamento'}</p></div>
      </div>}
    </Card>
    <div className="mt-4 grid gap-4 md:grid-cols-2">
      <Card title="Conferência do caixa"><p className="text-sm text-ink-muted">No fechamento, confira o dinheiro físico contado, compare com o saldo esperado e registre qualquer divergência.</p></Card>
      <Card title="Formas de recebimento"><p className="text-sm text-ink-muted">Dinheiro compõe o caixa físico. Pix e cartões são recebimentos eletrônicos e aparecem separados no resumo da sessão.</p></Card>
    </div>
    <Modal open={actionOpen} onClose={() => setActionOpen(false)} title={actionMode === 'close' ? 'Fechamento de caixa' : 'Abertura de caixa'} className="max-w-xl">
      {actionMode === 'close' ? <CashClosingForm sessionId={closingSessionId} /> : <CashOpeningForm />}
      <div className="mt-4 flex justify-end"><Button variant="outline" onClick={() => setActionOpen(false)}>Fechar janela</Button></div>
    </Modal>
  </PageContainer>;
}
