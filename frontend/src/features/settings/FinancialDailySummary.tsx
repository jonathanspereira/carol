'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface DailySummary {
  date: string;
  openingBalance: { cash: string | number; bank: string | number; total: string | number };
  salesReceived: string | number;
  receivablesReceived: string | number;
  otherIncome: string | number;
  totalInflows: string | number;
  purchasesPaid: string | number;
  billsPaid: string | number;
  otherExpenses: string | number;
  totalOutflows: string | number;
  closingBalance: { cash: string | number; bank: string | number; total: string | number };
  movement: { cash: string | number; bank: string | number };
}
const amount = (v: string | number) => Number(v || 0);
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

export function FinancialDailySummary() {
  const [date, setDate] = useState(today);
  const { data, isLoading, isError } = useQuery({
    queryKey: ['financial-daily-summary', date],
    queryFn: () => api.get<DailySummary>(`/financial/daily-summary?date=${date}`),
  });
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Resumo financeiro diário</h2><p className="text-sm text-ink-muted">Conciliação do saldo inicial, movimentações do dia e saldo final.</p></div>
      <div className="w-full sm:w-52"><Input label="Data" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
    </div>
    {isLoading ? <LoadingState /> : isError || !data ? <ErrorState /> : <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="Saldo inicial"><p className="text-2xl font-semibold">{formatCurrency(data.openingBalance.total)}</p><p className="text-xs text-ink-muted">Banco: {formatCurrency(data.openingBalance.bank)} · Espécie: {formatCurrency(data.openingBalance.cash)}</p></Card>
        <Card title="Entradas do dia"><p className="text-2xl font-semibold text-success">{formatCurrency(data.totalInflows)}</p><p className="text-xs text-ink-muted">Vendas líquidas + contas recebidas + outras entradas</p></Card>
        <Card title="Saídas do dia"><p className="text-2xl font-semibold">{formatCurrency(data.totalOutflows)}</p><p className="text-xs text-ink-muted">Compras + contas pagas + outras saídas</p></Card>
      </div>
      <Card title="Movimentações do dia">
        <div className="divide-y divide-line">
          <div className="flex justify-between py-2"><span>Vendas recebidas</span><b>{formatCurrency(data.salesReceived)}</b></div>
          <div className="flex justify-between py-2"><span>Contas a receber liquidadas</span><b>{formatCurrency(data.receivablesReceived)}</b></div>
          <div className="flex justify-between py-2"><span>Outras entradas</span><b>{formatCurrency(data.otherIncome)}</b></div>
          <div className="flex justify-between py-2"><span>Compras pagas</span><b>{formatCurrency(data.purchasesPaid)}</b></div>
          <div className="flex justify-between py-2"><span>Contas a pagar liquidadas</span><b>{formatCurrency(data.billsPaid)}</b></div>
          <div className="flex justify-between py-2"><span>Outras saídas</span><b>{formatCurrency(data.otherExpenses)}</b></div>
        </div>
      </Card>
      <Card title="Saldo final consolidado">
        <p className="text-3xl font-bold">{formatCurrency(data.closingBalance.total)}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-md bg-surface-subtle p-3"><p className="text-sm text-ink-muted">Banco / Pix / cartões</p><p className="text-xl font-semibold">{formatCurrency(data.closingBalance.bank)}</p><p className="text-xs text-ink-muted">Movimentação do dia: {formatCurrency(data.movement.bank)}</p></div>
          <div className="rounded-md bg-surface-subtle p-3"><p className="text-sm text-ink-muted">Dinheiro em espécie</p><p className="text-xl font-semibold">{formatCurrency(data.closingBalance.cash)}</p><p className="text-xs text-ink-muted">Movimentação do dia: {formatCurrency(data.movement.cash)}</p></div>
        </div>
      </Card>
    </>}
  </div>;
}
