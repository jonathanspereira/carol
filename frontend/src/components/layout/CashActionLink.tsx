'use client';
import { useState } from 'react';
import { Wallet } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { CashOpeningForm } from '@/features/cash-register/CashOpeningForm';
import { CashClosingForm } from '@/features/cash-register/CashClosingForm';

interface CashCurrent { status: 'CASH_OPEN' | 'CASH_CLOSED'; session?: { id: string }; }

/** Abre o fluxo de abertura/fechamento sem sair da tela atual. */
export function CashActionLink({ collapsed }: { collapsed?: boolean }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [actionMode, setActionMode] = useState<'open' | 'close'>('open');
  const [sessionId, setSessionId] = useState('');
  const { data, isLoading } = useQuery({ queryKey: ['cash-current'], queryFn: () => api.get<CashCurrent>('/cash-register/current'), refetchInterval: 30000 });
  const open = data?.status === 'CASH_OPEN';
  const label = open ? 'Caixa aberto' : 'Abrir caixa';
  return <>
    <button type="button" onClick={() => { setActionMode(open ? 'close' : 'open'); setSessionId(data?.session?.id ?? ''); setModalOpen(true); }} disabled={isLoading} title={label} aria-label={label} data-state={open ? 'open' : 'closed'}
      className={cn('mb-1 flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm font-semibold transition hover:opacity-90 disabled:opacity-60', collapsed && 'justify-center px-0', open ? 'border-success bg-green-50 text-success' : 'border-danger bg-red-50 text-danger')}>
      <Wallet className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">{label}</span>}
    </button>
    <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={actionMode === 'close' ? 'Fechamento de caixa' : 'Abertura de caixa'} className="max-w-xl">
      {actionMode === 'close' && sessionId ? <CashClosingForm sessionId={sessionId} /> : <CashOpeningForm />}
      <div className="mt-4 flex justify-end"><Button variant="outline" onClick={() => setModalOpen(false)}>Fechar</Button></div>
    </Modal>
  </>;
}
