'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import { PageContainer } from '@/components/layout/PageContainer';
import { SearchInput } from '@/components/ui/SearchInput';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { OrderForm } from '@/features/orders/OrderForm';
import { OrdersKanban } from '@/features/orders/kanban/OrdersKanban';
import { useHeaderCtx } from '@/components/layout/HeaderContext';

export default function OrdersPage() {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { success, error } = useToast();
  const params = useSearchParams();
  const { setHeader, clearHeader } = useHeaderCtx();

  // Dynamic header for orders: title + search (order number OR customer name) + cash badge + global +NOVO PEDIDO.
  // NOTE: single "Novo pedido" comes from global header; no duplicate in-page button.
  useEffect(() => {
    setHeader({ title: 'Pedidos', headerSearch: <SearchInput value={search} onChange={setSearch} placeholder="Buscar por nº do pedido ou nome do cliente..." className="w-full" /> });
    return () => clearHeader();
  }, [search, setHeader, clearHeader]);

  useEffect(() => { if (params.get('new') === '1') setOpen(true); }, [params]);

  const onSubmit = async (d: Record<string, unknown>) => {
    if (!(d.items as unknown[])?.length) { error('Adicione ao menos um item.'); return; }
    setSubmitting(true);
    try { await api.post('/orders', d); success('Pedido criado!'); setOpen(false); }
    catch (e) { error(e instanceof Error ? e.message : 'Erro ao criar pedido'); }
    finally { setSubmitting(false); }
  };

  return <PageContainer>
    {/* mobile search (header search is hidden on small screens) */}
    <div className="mb-3 md:hidden"><SearchInput value={search} onChange={setSearch} placeholder="Buscar por nº ou cliente..." /></div>
    <OrdersKanban search={search} />
    <Modal open={open} onClose={() => setOpen(false)} title="Novo pedido" className="max-w-3xl">
      <OrderForm onSubmit={onSubmit} submitting={submitting} onCancel={() => setOpen(false)} />
    </Modal>
  </PageContainer>;
}
