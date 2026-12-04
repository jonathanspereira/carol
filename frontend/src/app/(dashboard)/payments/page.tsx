'use client';
import { ResourceList } from '@/components/shared/ResourceList';
import { Badge } from '@/components/ui/Badge';
import { formatCurrency } from '@/lib/format';
interface Payment { id: string; method: string; amount: string; feeAmount: string; netAmount: string; status: string; }
const PT: Record<string, string> = { PIX: 'PIX', CASH: 'Dinheiro', DEBIT_CARD: 'Débito', CREDIT_CARD: 'Crédito' };
export default function PaymentsPage() {
  return <ResourceList<Payment> queryKey="payments" path="/payments" title="Pagamentos" description="Histórico de pagamentos" emptyTitle="Nenhum pagamento"
    columns={[{ key: 'method', header: 'Método', render: (p) => PT[p.method] ?? p.method }, { key: 'amount', header: 'Bruto', render: (p) => formatCurrency(p.amount) }, { key: 'feeAmount', header: 'Taxa', render: (p) => formatCurrency(p.feeAmount) }, { key: 'netAmount', header: 'Líquido', render: (p) => formatCurrency(p.netAmount) }, { key: 'status', header: 'Status', render: (p) => <Badge tone={p.status === 'PAID' ? 'success' : 'warning'}>{p.status}</Badge> }]} />;
}
