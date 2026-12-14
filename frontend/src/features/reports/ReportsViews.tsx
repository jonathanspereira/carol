'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency, formatNumber, formatDateTime } from '@/lib/format';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';

function n(v: unknown): number { const x = Number(v ?? 0); return Number.isFinite(x) ? x : 0; }

export function SummaryCards({ items }: { items: { label: string; value: string; hint?: string; tone?: 'up' | 'down' | 'neutral' }[] }) { return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.map((i) => <Card key={i.label}><p className="text-xs text-ink-muted">{i.label}</p><p className="mt-1 text-lg font-semibold">{i.value}</p>{i.hint && <p className="mt-1 text-xs text-ink-muted">{i.hint}</p>}</Card>)}</div>; }

export function BarChart({ data, valueKey, label }: { data: Array<Record<string, unknown>>; valueKey: string; label?: string }) { const max = Math.max(1, ...data.map((d) => n(d[valueKey]))); if (!data.length) return <EmptyState title="Sem dados no período" />; return <div className="space-y-1">{label && <p className="text-xs text-ink-muted">{label}</p>}<div className="flex h-40 items-end gap-1">{data.map((d, i) => { const key = String(d.date ?? d.day ?? d.name ?? i); const v = n(d[valueKey]); return <div key={key + i} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${key}: ${v}`}><div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max(2, (v / max) * 120)}px` }} /><span className="w-full truncate text-[9px] text-ink-subtle">{key.slice(5) || key}</span></div>; })}</div></div>; }

export function SimpleTable({ columns, rows }: { columns: { key: string; header: string; render?: (r: Record<string, unknown>) => React.ReactNode; align?: string }[]; rows: Record<string, unknown>[] }) { if (!rows.length) return <EmptyState title="Sem dados no período" />; return <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-subtle text-left text-xs uppercase tracking-wide text-ink-muted"><tr>{columns.map((c) => <th key={c.key} className="px-3 py-2 font-medium">{c.header}</th>)}</tr></thead><tbody className="divide-y divide-line">{rows.map((r, i) => <tr key={String(r.id ?? r.code ?? r.couponCode ?? i)} className="hover:bg-surface-subtle">{columns.map((c) => <td key={c.key} className="px-3 py-2">{c.render ? c.render(r) : String(r[c.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>; }

export function ResumoView({ qs, timezone }: { qs: string; timezone: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'summary', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/summary?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; const d = data ?? {}; const payments = (d.paymentBreakdown as Record<string, unknown>[]) ?? [];
  return <div className="space-y-4">
    <SummaryCards items={[{ label: 'Lucro acumulado', value: formatCurrency(n(d.accumulatedProfit)), hint: `${formatNumber(n(d.accumulatedOrders), 0)} pedidos entregues/concluídos desde o início` }, { label: 'Lucro no período', value: formatCurrency(n(d.periodProfit)), hint: `Margem ${n(d.periodProfitMargin).toFixed(2).replace('.', ',')}%` }, { label: 'Custos no período', value: formatCurrency(n(d.periodCost)) }, { label: 'Vendas brutas', value: formatCurrency(n(d.grossSales)) }, { label: 'Vendas líquidas', value: formatCurrency(n(d.netSales)) }, { label: 'Pedidos', value: formatNumber(n(d.totalOrders), 0) }, { label: 'Ticket médio', value: formatCurrency(n(d.averageOrderValue)) }, { label: 'Cancelados', value: formatNumber(n(d.cancelledOrders), 0) }, { label: 'Concluídos', value: formatNumber(n(d.completedOrders), 0) }, { label: 'Descontos', value: formatCurrency(n(d.discounts)) }]} />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Evolução de vendas"><BarChart data={(d.salesEvolution as Record<string, unknown>[]) ?? []} valueKey="revenue" /></Card>
      <Card title="Pagamento por método"><SimpleTable columns={[{ key: 'method', header: 'Método' }, { key: 'count', header: 'Qtd' }, { key: 'totalAmount', header: 'Valor', render: (r) => formatCurrency(n(r.totalAmount)) }]} rows={payments} /></Card>
    </div>
  </div>;
}

export function VendasView({ qs }: { qs: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'sales-details', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/sales-details?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; const d = data ?? {};
  return <div className="space-y-4">
    <SummaryCards items={[{ label: 'Vendas brutas', value: formatCurrency(n(d.grossSales)) }, { label: 'Descontos', value: formatCurrency(n(d.discounts)) }, { label: 'Vendas líquidas', value: formatCurrency(n(d.netSales)) }, { label: 'Pedidos', value: formatNumber(n(d.orderCount), 0) }, { label: 'Ticket médio', value: formatCurrency(n(d.averageTicket)) }]} />
    <div className="grid gap-4 lg:grid-cols-2"><Card title="Vendas ao longo do tempo"><BarChart data={(d.salesEvolution as Record<string, unknown>[]) ?? []} valueKey="revenue" /></Card><Card title="Pedidos por dia"><BarChart data={(d.ordersByDay as Record<string, unknown>[]) ?? []} valueKey="orders" /></Card></div>
    <Card title="Vendas por produto"><SimpleTable columns={[{ key: 'name', header: 'Produto' }, { key: 'quantity', header: 'Qtd' }, { key: 'revenue', header: 'Receita', render: (r) => formatCurrency(n(r.revenue)) }]} rows={(d.salesByProduct as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Vendas por categoria"><SimpleTable columns={[{ key: 'category', header: 'Categoria' }, { key: 'quantity', header: 'Qtd' }, { key: 'revenue', header: 'Receita', render: (r) => formatCurrency(n(r.revenue)) }]} rows={(d.salesByCategory as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Vendas por forma de pagamento"><SimpleTable columns={[{ key: 'method', header: 'Método' }, { key: 'orderCount', header: 'Pedidos' }, { key: 'totalAmount', header: 'Valor', render: (r) => formatCurrency(n(r.totalAmount)) }]} rows={(d.salesByPaymentMethod as Record<string, unknown>[]) ?? []} /></Card>
  </div>;
}

export function CostStructureView({ qs }: { qs: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'cost-breakdown', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/cost-breakdown?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />;
  const d = data ?? {}; const summary = (d.summary as Record<string, unknown>) ?? {};
  const rows = (d.rows as Record<string, unknown>[]) ?? [];
  return <div className="space-y-4">
    <SummaryCards items={[
      { label: 'CMV (insumos + embalagem)', value: formatCurrency(n(summary.cmv)) },
      { label: 'Pró-labore', value: formatCurrency(n(summary.labor)) },
      { label: 'Despesas fixas', value: formatCurrency(n(summary.fixedExpenses)) },
      { label: 'Impostos', value: formatCurrency(n(summary.taxes)) },
      { label: 'Taxas de pagamento', value: formatCurrency(n(summary.paymentFees)) },
      { label: 'Lucro após taxas', value: summary.profitAvailable === false ? 'Indisponível' : formatCurrency(n(summary.profit)) },
    ]} />
    {n(summary.itemsWithoutSnapshot) > 0 && <p className="rounded-md bg-surface-muted p-3 text-xs text-ink-muted">{formatNumber(n(summary.itemsWithoutSnapshot), 0)} de {formatNumber(n(summary.itemsTotal), 0)} item(ns) sem composição histórica. O lucro total não é exibido para evitar um resultado incompleto; os custos e lucros dos itens com composição continuam disponíveis abaixo.</p>}
    <Card title="Composição de custos por item vendido">
      <SimpleTable columns={[
        { key: 'date', header: 'Data', render: (r) => formatDateTime(String(r.date)) },
        { key: 'orderNumber', header: 'Pedido' }, { key: 'product', header: 'Produto' },
        { key: 'quantity', header: 'Qtd.' },
        { key: 'revenue', header: 'Venda', render: (r) => formatCurrency(n(r.revenue)) },
        { key: 'cmv', header: 'CMV', render: (r) => formatCurrency(n(r.cmv)) },
        { key: 'labor', header: 'Pró-labore', render: (r) => formatCurrency(n(r.labor)) },
        { key: 'fixedExpenses', header: 'Fixas', render: (r) => formatCurrency(n(r.fixedExpenses)) },
        { key: 'taxes', header: 'Impostos', render: (r) => formatCurrency(n(r.taxes)) },
        { key: 'paymentFees', header: 'Taxas', render: (r) => formatCurrency(n(r.paymentFees)) },
        { key: 'profit', header: 'Lucro', render: (r) => r.snapshotMissing ? 'Sem composição' : formatCurrency(n(r.profit)) },
      ]} rows={rows} />
    </Card>
  </div>;
}

export function CuponsView({ qs }: { qs: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'coupons', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/coupons?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; const d = data ?? {}; const rows = (d.rows as Record<string, unknown>[]) ?? [];
  return <div className="space-y-4"><SummaryCards items={[{ label: 'Cupons usados', value: formatNumber(rows.length, 0) }, { label: 'Pedidos com cupom', value: formatNumber(n(d.totalOrdersWithCoupon ?? d.ordersUsingCoupons), 0) }, { label: 'Descontos concedidos', value: formatCurrency(n(d.totalDiscounts)) }, { label: 'Receita gerada', value: formatCurrency(n(d.revenueGenerated)) }]} />
    <Card title="Performance de cupons"><SimpleTable columns={[{ key: 'couponCode', header: 'Cupom' }, { key: 'usageCount', header: 'Usos' }, { key: 'totalDiscounts', header: 'Descontos', render: (r) => formatCurrency(n(r.totalDiscounts)) }, { key: 'revenueGenerated', header: 'Receita', render: (r) => formatCurrency(n(r.revenueGenerated)) }, { key: 'orderCount', header: 'Pedidos' }]} rows={rows} /></Card></div>;
}

export function UtmView({ qs }: { qs: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'utm', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/utm?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; const d = data ?? {};
  return <div className="space-y-4">
    <SummaryCards items={[{ label: 'Receita atribuída', value: formatCurrency(n(d.revenueAttributed)) }, { label: 'Sem atribuição', value: formatNumber(n(d.unattributedOrders), 0) }, { label: 'Pedidos', value: formatNumber(n((d.totals as Record<string, unknown>)?.orders), 0) }]} />
    <Card title="Pedidos por origem"><SimpleTable columns={[{ key: 'source', header: 'utm_source' }, { key: 'orders', header: 'Pedidos' }]} rows={(d.ordersBySource as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Receita por origem"><SimpleTable columns={[{ key: 'source', header: 'Origem' }, { key: 'revenue', header: 'Receita', render: (r) => formatCurrency(n(r.revenue)) }, { key: 'orders', header: 'Pedidos' }]} rows={(d.revenueBySource as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Performance por campanha"><SimpleTable columns={[{ key: 'campaign', header: 'utm_campaign' }, { key: 'orders', header: 'Pedidos' }, { key: 'revenue', header: 'Receita', render: (r) => formatCurrency(n(r.revenue)) }]} rows={(d.campaignPerformance as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Vendas por meio"><SimpleTable columns={[{ key: 'key', header: 'utm_medium' }, { key: 'orders', header: 'Pedidos' }, { key: 'revenue', header: 'Receita', render: (r) => formatCurrency(n(r.revenue)) }]} rows={(d.salesByMedium as Record<string, unknown>[]) ?? []} /></Card>
    <Card title="Sem atribuição"><p className="text-sm text-ink-muted">Pedidos sem UTM são contabilizados como <strong>unattributed</strong>; nada é inventado. Conversão só é exibida quando houver dados confiáveis de sessão/visita.</p></Card>
  </div>;
}

export function ClientesView({ qs }: { qs: string }) {
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'customers', qs], queryFn: () => api.get<Record<string, unknown>>(`/reports/customers?${qs}`) });
  if (isLoading) return <LoadingState />; if (isError) return <ErrorState />; const d = data ?? {}; const rows = (d.rows as Record<string, unknown>[]) ?? (d.customers as Record<string, unknown>[]) ?? [];
  return <div className="space-y-4"><SummaryCards items={[{ label: 'Clientes', value: formatNumber(n(d.totalCustomers ?? rows.length), 0) }, { label: 'Recorrentes', value: formatNumber(n(d.repeatCustomers), 0) }]} />
    <Card title="Clientes no período"><SimpleTable columns={[{ key: 'customerName', header: 'Cliente' }, { key: 'orderCount', header: 'Pedidos' }, { key: 'totalSpent', header: 'Total', render: (r) => formatCurrency(n(r.totalSpent)) }, { key: 'averageTicket', header: 'Ticket médio', render: (r) => formatCurrency(n(r.averageTicket)) }, { key: 'lastPurchase', header: 'Última compra', render: (r) => (r.lastPurchase ? formatDateTime(String(r.lastPurchase)) : '—') }, { key: 'purchaseFrequency', header: 'Frequência' }]} rows={rows} /></Card></div>;
}

const STATUS_OPTIONS = [{ value: 'ALL', label: 'Todos' }, { value: 'PENDING', label: 'Recebido' }, { value: 'CONFIRMED', label: 'Confirmado' }, { value: 'IN_PREPARATION', label: 'Em preparo' }, { value: 'READY', label: 'Pronto' }, { value: 'OUT_FOR_DELIVERY', label: 'Em entrega' }, { value: 'DELIVERED', label: 'Entregue' }, { value: 'COMPLETED', label: 'Concluído' }, { value: 'CANCELLED', label: 'Cancelado' }];
const SOURCE_OPTIONS = [{ value: 'ALL', label: 'Todas' }, { value: 'ONLINE', label: 'Online' }, { value: 'INTERNAL', label: 'Interno' }];
const FULFILLMENT_OPTIONS = [{ value: 'ALL', label: 'Todos' }, { value: 'PICKUP', label: 'Retirada' }, { value: 'DELIVERY', label: 'Entrega' }];
const PAYMENT_OPTIONS = [{ value: 'ALL', label: 'Todos' }, { value: 'PIX', label: 'PIX' }, { value: 'CASH', label: 'Dinheiro' }, { value: 'DEBIT_CARD', label: 'Débito' }, { value: 'CREDIT_CARD', label: 'Crédito' }];

export function HistoricoView({ qs, timezone }: { qs: string; timezone: string }) {
  const router = useRouter(); const [page, setPage] = useState(1); const [search, setSearch] = useState(''); const [status, setStatus] = useState('ALL'); const [source, setSource] = useState('ALL'); const [orderType, setOrderType] = useState('ALL'); const [paymentMethod, setPaymentMethod] = useState('ALL'); const [sort, setSort] = useState('createdAt'); const [sortOrder, setSortOrder] = useState('desc');
  const query = `${qs}&page=${page}&pageSize=20${search ? `&search=${encodeURIComponent(search)}` : ''}${status !== 'ALL' ? `&status=${status}` : ''}${source !== 'ALL' ? `&source=${source}` : ''}${orderType !== 'ALL' ? `&orderType=${orderType}` : ''}${paymentMethod !== 'ALL' ? `&paymentMethod=${paymentMethod}` : ''}&sort=${sort}&sortOrder=${sortOrder}`;
  const { data, isLoading, isError } = useQuery({ queryKey: ['reports', 'history', query], queryFn: () => api.get<{ data: Record<string, unknown>[]; meta: { page: number; totalPages: number; total: number } }>(`/reports/history?${query}`) });
  const rows = data?.data ?? [];
  return <Card title="Histórico de Pedidos">
    <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <Input placeholder="Buscar pedido ou cliente..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} options={STATUS_OPTIONS} />
      <Select value={source} onChange={(e) => { setSource(e.target.value); setPage(1); }} options={SOURCE_OPTIONS} />
      <Select value={orderType} onChange={(e) => { setOrderType(e.target.value); setPage(1); }} options={FULFILLMENT_OPTIONS} />
      <Select value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }} options={PAYMENT_OPTIONS} />
      <Select value={sort} onChange={(e) => setSort(e.target.value)} options={[{ value: 'createdAt', label: 'Data' }, { value: 'total', label: 'Valor' }, { value: 'orderNumber', label: 'Número' }]} />
      <Select value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} options={[{ value: 'desc', label: 'Maior → menor' }, { value: 'asc', label: 'Menor → maior' }]} />
    </div>
    {isLoading ? <LoadingState /> : isError ? <ErrorState /> : <>
      <SimpleTable columns={[
        { key: 'orderNumber', header: 'Pedido', render: (r) => <button className="font-medium text-brand-700 hover:underline" onClick={() => router.push(`/orders/${r.id}`)}>{String(r.orderNumber)}</button> },
        { key: 'customerName', header: 'Cliente' },
        { key: 'createdAt', header: 'Data/hora', render: (r) => formatDateTime(String(r.createdAt), timezone) },
        { key: 'source', header: 'Origem' }, { key: 'fulfillmentType', header: 'Tipo' }, { key: 'paymentMethod', header: 'Pagamento' }, { key: 'total', header: 'Total', render: (r) => formatCurrency(n(r.total)) }, { key: 'status', header: 'Status', render: (r) => <Badge tone={r.status === 'CANCELLED' ? 'danger' : 'success'}>{String(r.status)}</Badge> },
      ]} rows={rows} />
      {data && <Pagination page={page} totalPages={data.meta.totalPages} onPageChange={setPage} />}
    </>}
  </Card>;
}
