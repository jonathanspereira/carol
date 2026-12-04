'use client';
import { ResourceList } from '@/components/shared/ResourceList';
interface Customer { id: string; name: string; phone?: string; email?: string; cpf?: string; }
export default function CustomersPage() {
  return <ResourceList<Customer> queryKey="customers" path="/customers" title="Clientes" description="Gerencie seus clientes" searchPlaceholder="Buscar nome, telefone, CPF..." emptyTitle="Nenhum cliente"
    columns={[{ key: 'name', header: 'Nome' }, { key: 'phone', header: 'Telefone', render: (c) => c.phone ?? '—' }, { key: 'email', header: 'E-mail', render: (c) => c.email ?? '—' }, { key: 'cpf', header: 'CPF', render: (c) => c.cpf ?? '—' }]} />;
}
