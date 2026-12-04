'use client';
import { ResourceList } from '@/components/shared/ResourceList';
import { Badge } from '@/components/ui/Badge';
interface User { id: string; name: string; email: string; active: boolean; roles: string[]; }
export default function UsersPage() {
  return <ResourceList<User> queryKey="users" path="/users" title="Usuários" description="Equipe e acessos" searchPlaceholder="Buscar usuário..." emptyTitle="Nenhum usuário"
    columns={[{ key: 'name', header: 'Nome' }, { key: 'email', header: 'E-mail' }, { key: 'roles', header: 'Papéis', render: (u) => u.roles?.join(', ') || '—' }, { key: 'active', header: 'Status', render: (u) => u.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge> }]} />;
}
