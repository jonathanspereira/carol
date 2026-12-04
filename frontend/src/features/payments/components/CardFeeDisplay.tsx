import { Card } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/format';
export function CardFeeDisplay({ gross, fee, net }: { gross: number | string; fee: number | string; net: number | string }) {
  return <Card title="Taxa de cartão"><div className="space-y-1 text-sm"><Row label="Valor bruto" value={formatCurrency(gross)} /><Row label="Taxa (despesa)" value={`- ${formatCurrency(fee)}`} /><div className="border-t border-line pt-1"><Row label="Recebimento líquido" value={formatCurrency(net)} bold /></div><p className="text-xs text-ink-muted">O preço anunciado ao cliente não muda; a taxa é despesa financeira.</p></div></Card>;
}
function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}><span className="text-ink-muted">{label}</span><span>{value}</span></div>; }
