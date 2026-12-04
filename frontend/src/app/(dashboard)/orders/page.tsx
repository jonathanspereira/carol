'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ResourceList } from '@/components/shared/ResourceList';
import { OrderForm } from '@/features/orders/OrderForm';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency, formatDateTime } from '@/lib/format';

interface Order{id:string;orderNumber:string;customer?:{name:string}|null;total:string;status:string;paymentStatus:string;createdAt:string;}
const OP:Record<string,string>={DRAFT:'Rascunho',PENDING:'Pendente',CONFIRMED:'Confirmado',IN_PREPARATION:'Em preparo',READY:'Pronto',OUT_FOR_DELIVERY:'Saiu p/ entrega',DELIVERED:'Entregue',COMPLETED:'Concluído',CANCELLED:'Cancelado'};
const PP:Record<string,string>={PENDING:'Não pago',PARTIALLY_PAID:'Parcial',PAID:'Pago',PARTIALLY_REFUNDED:'Estorno parcial',REFUNDED:'Estornado'};

export default function OrdersPage(){
  const [open, setOpen] = useState(false);
  const params = useSearchParams();
  useEffect(() => { if (params.get('new') === '1') setOpen(true); }, [params]);
  const [submitting, setSubmitting] = useState(false);
  const { success, error } = useToast();

  const onSubmit = async (d: Record<string, unknown>) => {
    if (!(d.items as unknown[])?.length) { error('Adicione ao menos um item.'); return; }
    setSubmitting(true);
    try { await api.post('/orders', d); success('Pedido criado!'); setOpen(false); }
    catch (e) { error(e instanceof Error ? e.message : 'Erro ao criar pedido'); }
    finally { setSubmitting(false); }
  };

  return <>
    <ResourceList<Order> queryKey="orders" path="/orders" title="Pedidos" description="Gerencie todos os pedidos" searchPlaceholder="Buscar por nº ou cliente..." emptyTitle="Nenhum pedido"
      action={<Button size="sm" icon={<Plus className="h-4 w-4"/>} onClick={() => setOpen(true)}>Novo pedido</Button>}
      columns={[
        {key:'orderNumber',header:'Nº'},{key:'customer',header:'Cliente',render:(o)=>o.customer?.name??'Balcão'},{key:'createdAt',header:'Data',render:(o)=>formatDateTime(o.createdAt)},
        {key:'total',header:'Total',render:(o)=>formatCurrency(o.total)},{key:'status',header:'Operação',render:(o)=><Badge tone="info">{OP[o.status]??o.status}</Badge>},
        {key:'paymentStatus',header:'Pagamento',render:(o)=><Badge tone={o.paymentStatus==='PAID'?'success':'warning'}>{PP[o.paymentStatus]??o.paymentStatus}</Badge>}]}/>
    <Modal open={open} onClose={() => setOpen(false)} title="Novo pedido" className="max-w-3xl">
      <OrderForm onSubmit={onSubmit} submitting={submitting} onCancel={() => setOpen(false)} />
    </Modal>
  </>;
}
