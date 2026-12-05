import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/format';

export interface OrderSummaryItem { name: string; quantity: number | string; total?: number | string; }
export interface OrderTotals { subtotal: number | string; discountTotal: number | string; deliveryFee: number | string; total: number | string; }

/** Order summary: lists order items ABOVE subtotal, then discounts, delivery, total. */
export function OrderSummary({ totals, items = [] }: { totals: OrderTotals; items?: OrderSummaryItem[] }) {
  return (
    <Card title="Resumo">
      {items.length > 0 && (
        <ul className="mb-3 space-y-1 border-b border-line pb-3 text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex justify-between gap-2"><span className="truncate text-ink-muted">{it.quantity}× {it.name}</span><span>{it.total !== undefined ? formatCurrency(it.total) : ''}</span></li>
          ))}
        </ul>
      )}
      <div className="space-y-2 text-sm">
        <R label="Subtotal" value={formatCurrency(totals.subtotal)} />
        <R label="Descontos" value={`- ${formatCurrency(totals.discountTotal)}`} />
        <R label="Taxa de entrega" value={formatCurrency(totals.deliveryFee)} />
        <div className="border-t border-line pt-2"><R label="Total" value={formatCurrency(totals.total)} bold /></div>
      </div>
    </Card>
  );
}
function R({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'text-base font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
