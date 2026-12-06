'use client';
import Link from 'next/link';
import { Wallet } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

interface CashCurrent { status: 'CASH_OPEN' | 'CASH_CLOSED'; }

/**
 * "Abrir Caixa" link (above Painel). GREEN when cash open; red when closed.
 * State is exposed via data-state + tooltip; the header badge shows CAIXA ABERTO/FECHADO separately.
 */
export function CashActionLink({ collapsed }: { collapsed?: boolean }) {
  const { data } = useQuery({ queryKey: ['cash-current'], queryFn: () => api.get<CashCurrent>('/cash-register/current'), refetchInterval: 30000 });
  const open = data?.status === 'CASH_OPEN';
  const label = open ? 'Caixa aberto' : 'Abrir caixa';
  return (
    <Link href="/cash-register" title={label} aria-label={label} data-state={open ? 'open' : 'closed'}
      className={cn('mb-1 flex items-center gap-3 rounded-md border px-3 py-2 text-sm font-semibold transition hover:opacity-90',
        collapsed && 'justify-center px-0',
        // GREEN when cash OPEN; red/danger when closed
        open ? 'border-success bg-green-50 text-success' : 'border-danger bg-red-50 text-danger')}>
      <Wallet className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">{open ? 'Caixa aberto' : 'Abrir caixa'}</span>}
    </Link>
  );
}
