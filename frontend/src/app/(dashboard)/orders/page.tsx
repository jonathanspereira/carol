'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ResourceList } from '@/components/shared/ResourceList';
import { formatCurrency, formatDateTime } from '@/lib/format';

interface Order { id: string; orderNumber: string; customer?: { name: string } | null; total: string; status: string; paymentStatus: string; createdAt: string; }
const ORDER_STATUS_PT: Record<string, string> = { DRAFT: 'Rascunho', PENDING: 'Pendente', CONFIRMED: 'Confirmado', IN_PREPARATION: 'Em preparo', READY: 'Pronto', OUT_FOR_DELIVERY: 'Saiu p/ entrega', DELIVERED: 'Entregue', COMPLETED: 'Concluído', CANCELLED: 'Cancelado' };
const PAY_PT: Record<string, string> = { PENDING: 'Não pago', PARTIALLY_PAID: 'Parcial', PAID: 'Pago', PARTIALLY_REFUNDED: 'Estorno parcial', REFUNDED: 'Estornado' };

export default function OrdersPage() {
  const router = useRouter();
  return <ResourceList<Order> queryKey="orders" path="/orders" title="Pedidos" description="Gerencie todos os pedidos" searchPlaceholder="Buscar por nº ou cliente..." emptyTitle="Nenhum pedido"
    action={<Link href="/orders/new"><Button size="sm" icon={<Plus className="h-4 w-4" />}>Novo pedido</Button></Link>}
    columns={[
      { key: 'orderNumber', header: 'Nº' }, { key: 'customer', header: 'Cliente', render: (o) => o.customer?.name ?? 'Balcão' },
      { key: 'createdAt', header: 'Data', render: (o) => formatDateTime(o.createdAt) }, { key: 'total', header: 'Total', render: (o) => formatCurrency(o.total) },
      { key: 'status', header: 'Operação', render: (o) => <Badge tone="info">{ORDER_STATUS_PT[o.status] ?? o.status}</Badge> },
      { key: 'paymentStatus', header: 'Pagamento', render: (o) => <Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'warning'}>{PAY_PT[o.paymentStatus] ?? o.paymentStatus}</Badge> }
    ]}
    rowKey={(o) => o.id} />;
  void router;
}
