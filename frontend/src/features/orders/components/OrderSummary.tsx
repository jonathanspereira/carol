import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/format';
export interface OrderTotals { subtotal: number | string; discountTotal: number | string; deliveryFee: number | string; total: number | string; }
export function OrderSummary({ totals }: { totals: OrderTotals }) {
  return <Card title="Resumo"><div className="space-y-2 text-sm">
    <Row label="Subtotal" value={formatCurrency(totals.subtotal)} /><Row label="Descontos" value={`- ${formatCurrency(totals.discountTotal)}`} />
    <Row label="Taxa de entrega" value={formatCurrency(totals.deliveryFee)} /><div className="border-t border-line pt-2"><Row label="Total" value={formatCurrency(totals.total)} bold /></div>
  </div></Card>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'text-base font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
