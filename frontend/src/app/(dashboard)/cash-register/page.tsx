'use client';
import { CashOpeningForm } from '@/features/cash-register/CashOpeningForm';
import { CashClosingForm } from '@/features/cash-register/CashClosingForm';
import { CashRegisterStatus } from '@/components/layout/CashRegisterStatus';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';

interface CashCurrent { status: 'CASH_OPEN' | 'CASH_CLOSED'; session?: { id: string; openingBalance: string }; }
export default function CashRegisterPage() {
  const { data } = useQuery({ queryKey: ['cash-current'], queryFn: () => api.get<CashCurrent>('/cash-register/current') });
  const open = data?.status === 'CASH_OPEN';
  return <PageContainer>
    <PageHeader title="Caixa" description="Abertura, movimentações e fechamento" action={<CashRegisterStatus />} />
    <div className="grid gap-4 md:grid-cols-2">
      {!open ? <Card title="Abrir caixa"><CashOpeningForm /></Card> : <Card title="Fechar caixa"><CashClosingForm sessionId={data?.session?.id ?? ''} /></Card>}
      <Card title="Movimentações"><p className="text-sm text-ink-muted">Depósitos, sangrias e ajustes autorizados. Apenas dinheiro físico afeta o saldo do caixa. PIX e cartão são recebimentos eletrônicos.</p></Card>
    </div>
  </PageContainer>;
}
