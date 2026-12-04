'use client';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Wallet, TrendingUp, AlertTriangle, CreditCard, Receipt } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { formatCurrency, formatNumber } from '@/lib/format';
import { api } from '@/lib/api';

interface FinancialSummary { totalRevenue: string; dailyAverageRevenue: string; totalCosts: string; laborCosts: string; profit: string; currentAvailableBalance: string; cardFees: string; }

function Kpi({ label, value, icon, tone }: { label: string; value: string; icon: React.ReactNode; tone?: string }) {
  return <Card className="flex items-center gap-4"><span className={'flex h-10 w-10 items-center justify-center rounded-lg ' + (tone ?? 'bg-brand-50 text-brand-600')}>{icon}</span><div><p className="text-xs text-ink-muted">{label}</p><p className="text-lg font-semibold text-ink">{value}</p></div></Card>;
}

export default function DashboardPage() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['dashboard-financial'], queryFn: () => api.get<FinancialSummary>('/financial/summary') });
  const orders = useQuery({ queryKey: ['dashboard-orders'], queryFn: () => api.get<{ meta: { total: number } }>('/orders?page=1&pageSize=1') });
  const inventory = useQuery({ queryKey: ['dashboard-inventory'], queryFn: () => api.get<{ alerts: unknown[] }>('/inventory') });

  if (isLoading) return <PageContainer><LoadingState /></PageContainer>;
  if (isError) return <PageContainer><ErrorState message="Não foi possível carregar o painel." onRetry={() => refetch()} /></PageContainer>;

  return <PageContainer>
    <PageHeader title="Painel" description="Visão geral do seu negócio" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Receita total" value={formatCurrency(data?.totalRevenue)} icon={<TrendingUp className="h-5 w-5" />} />
      <Kpi label="Média diária" value={formatCurrency(data?.dailyAverageRevenue)} icon={<Receipt className="h-5 w-5" />} />
      <Kpi label="Lucro" value={formatCurrency(data?.profit)} icon={<Wallet className="h-5 w-5" />} tone="bg-green-50 text-green-600" />
      <Kpi label="Saldo disponível" value={formatCurrency(data?.currentAvailableBalance)} icon={<Wallet className="h-5 w-5" />} />
      <Kpi label="Pedidos" value={formatNumber(orders.data?.meta?.total ?? 0)} icon={<ShoppingCart className="h-5 w-5" />} />
      <Kpi label="Custos totais" value={formatCurrency(data?.totalCosts)} icon={<Receipt className="h-5 w-5" />} tone="bg-amber-50 text-amber-600" />
      <Kpi label="Taxas de cartão" value={formatCurrency(data?.cardFees)} icon={<CreditCard className="h-5 w-5" />} tone="bg-amber-50 text-amber-600" />
      <Kpi label="Alertas de estoque" value={formatNumber(inventory.data?.alerts?.length ?? 0)} icon={<AlertTriangle className="h-5 w-5" />} tone="bg-red-50 text-red-600" />
    </div>
  </PageContainer>;
}
