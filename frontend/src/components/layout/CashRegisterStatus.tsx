'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime } from '@/lib/format';

interface CashCurrent { status: 'CASH_OPEN' | 'CASH_CLOSED'; openedAt?: string; operatorId?: string; }
export function CashRegisterStatus() {
  const { data } = useQuery({ queryKey: ['cash-current'], queryFn: () => api.get<CashCurrent>('/cash-register/current'), refetchInterval: 30000 });
  const open = data?.status === 'CASH_OPEN';
  return <div className="flex items-center gap-2" title={open && data?.openedAt ? `Aberto em ${formatDateTime(data.openedAt)}` : 'Caixa fechado'}>
    {open ? <Badge tone="success">CAIXA ABERTO</Badge> : <Badge tone="neutral">CAIXA FECHADO</Badge>}
  </div>;
}
