'use client';
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Switch } from '@/components/ui/Switch';
import { Modal } from '@/components/ui/Modal';
import { LoadingState, ErrorState, EmptyState } from '@/components/ui/States';
import { Pagination } from '@/components/ui/Pagination';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';

interface StoreUser { id: string; name: string; email: string; active: boolean; roles: string[]; createdAt?: string; }
interface RoleInfo { id: string; name: string; slug: string; description?: string | null; permissions: string[]; }
interface PageResult<T> { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number }; }

export function StoreUsers() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('users.manage'); const canManageRoles = hasPermission('roles.manage');
  const [page, setPage] = useState(1); const [search, setSearch] = useState(''); const [inviteOpen, setInviteOpen] = useState(false); const [editUser, setEditUser] = useState<StoreUser | null>(null);

  const { data, isLoading, isError } = useQuery({ queryKey: ['users', page, search], queryFn: () => api.get<PageResult<StoreUser>>(`/users?page=${page}&pageSize=20${search ? `&search=${encodeURIComponent(search)}` : ''}`) });
  const rolesQuery = useQuery({ queryKey: ['users-roles'], queryFn: () => api.get<RoleInfo[]>('/users/roles').catch(() => [] as RoleInfo[]), enabled: canManage });
  const roles = rolesQuery.data ?? [];

  const invalidate = () => qc.invalidateQueries({ queryKey: ['users'] });
  const rows = data?.data ?? [];

  return <div className="space-y-4">
    <Card title="Usuários da loja" action={canManage ? <Button size="sm" onClick={() => setInviteOpen(true)}>+ Convidar / registrar</Button> : undefined}>
      <div className="mb-3"><Input placeholder="Buscar por nome ou e-mail..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} /></div>
      {isLoading ? <LoadingState /> : isError ? <ErrorState /> : rows.length === 0 ? <EmptyState title="Nenhum usuário" description="Nenhum usuário encontrado nesta loja." /> : <>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-surface-subtle text-left text-xs uppercase text-ink-muted"><tr><th className="px-3 py-2">Nome</th><th className="px-3 py-2">E-mail</th><th className="px-3 py-2">Papéis</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Ações</th></tr></thead><tbody className="divide-y divide-line">{rows.map((u) => <tr key={u.id}><td className="px-3 py-2 font-medium">{u.name}</td><td className="px-3 py-2 text-ink-muted">{u.email}</td><td className="px-3 py-2">{u.roles?.length ? u.roles.join(', ') : '—'}</td><td className="px-3 py-2">{u.active ? <Badge tone="success">Ativo</Badge> : <Badge tone="neutral">Inativo</Badge>}</td><td className="px-3 py-2">{canManage && <Button type="button" variant="ghost" size="sm" onClick={() => setEditUser(u)}>Editar</Button>}</td></tr>)}</tbody></table></div>
        {data && data.meta.totalPages > 1 && <Pagination page={page} totalPages={data.meta.totalPages} onPageChange={setPage} />}
      </>}
    </Card>

    {canManageRoles && roles.length > 0 && <RolesPermissions roles={roles} />}

    <UserModal open={inviteOpen} title="Registrar usuário" roles={roles} onClose={() => setInviteOpen(false)} canManage={canManage} initial={null} onSubmit={async (payload) => { try { await api.post('/users', { ...payload, password: payload.password }); success('Usuário criado'); setInviteOpen(false); invalidate(); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } }} />
    <UserModal open={!!editUser} title="Editar usuário" roles={roles} onClose={() => setEditUser(null)} canManage={canManage} initial={editUser} onSubmit={async (payload) => { if (!editUser) return; try { await api.patch(`/users/${editUser.id}`, { name: payload.name, email: payload.email, active: payload.active, roleSlugs: payload.roleSlugs }); success('Usuário atualizado'); setEditUser(null); invalidate(); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } }} />
  </div>;
}

interface UserPayload { name: string; email: string; password?: string; active: boolean; roleSlugs: string[]; }

function UserModal({ open, title, roles, onClose, onSubmit, canManage, initial }: { open: boolean; title: string; roles: RoleInfo[]; onClose: () => void; onSubmit: (p: UserPayload) => Promise<void>; canManage: boolean; initial: StoreUser | null }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [active, setActive] = useState(true); const [selected, setSelected] = useState<string[]>([]);
  // reset on open
  const [lastKey, setLastKey] = useState(''); const key = `${open}:${initial?.id ?? 'new'}`; if (key !== lastKey) { setLastKey(key); setName(initial?.name ?? ''); setEmail(initial?.email ?? ''); setPassword(''); setActive(initial?.active ?? true); setSelected(initial?.roles ?? []); }
  const toggleRole = (slug: string) => setSelected((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
  const [busy, setBusy] = useState(false);
  return <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="outline" onClick={onClose}>Cancelar</Button><Button loading={busy} disabled={!canManage} onClick={async () => { setBusy(true); try { await onSubmit({ name: name.trim(), email: email.trim(), password: password || undefined, active, roleSlugs: selected }); } finally { setBusy(false); } }}>Salvar</Button></>}>
    <div className="space-y-3">
      <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManage} />
      <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canManage} />
      {!initial && <Input label="Senha inicial (mín. 8 caracteres)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} disabled={!canManage} autoComplete="new-password" />}
      <Switch label={active ? 'Ativo' : 'Inativo'} checked={active} onCheckedChange={setActive} disabled={!canManage} />
      {roles.length > 0 && <div><p className="mb-1 text-sm font-medium">Papéis</p><div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-line p-2">{roles.map((r) => <label key={r.slug} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selected.includes(r.slug)} onChange={() => toggleRole(r.slug)} disabled={!canManage} />{r.name} <span className="text-xs text-ink-muted">({r.slug})</span></label>)}</div></div>}
    </div>
  </Modal>;
}

function RolesPermissions({ roles }: { roles: RoleInfo[] }) {
  const qc = useQueryClient(); const { success, error } = useToast();
  const { data: permissions } = useQuery({ queryKey: ['permissions'], queryFn: () => api.get<{ id: string; key: string; description?: string | null }[]>('/permissions').catch(() => []) });
  const all = permissions ?? [];
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const permsFor = (r: RoleInfo) => drafts[r.id] ?? r.permissions;
  const toggle = (roleId: string, key: string, current: string[]) => setDrafts((d) => ({ ...d, [roleId]: current.includes(key) ? current.filter((x) => x !== key) : [...current, key] }));
  const save = async (roleId: string) => { try { await api.patch(`/roles/${roleId}/permissions`, { permissions: permsFor(roles.find((r) => r.id === roleId)!) }); success('Permissões atualizadas'); qc.invalidateQueries({ queryKey: ['users-roles'] }); } catch (e) { error(e instanceof Error ? e.message : 'Erro'); } };
  return <Card title="Papéis e permissões">
    <div className="space-y-3">{roles.map((r) => { const selected = permsFor(r); return <details key={r.id} className="rounded-md border border-line px-3 py-2 text-sm"><summary className="cursor-pointer font-medium">{r.name} <span className="text-xs text-ink-muted">({r.slug})</span></summary><div className="mt-2 grid max-h-48 gap-1 overflow-y-auto sm:grid-cols-2">{all.map((p) => <label key={p.key} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selected.includes(p.key)} onChange={() => toggle(r.id, p.key, selected)} />{p.key}</label>)}</div><div className="mt-2 flex justify-end"><Button type="button" size="sm" variant="outline" onClick={() => save(r.id)}>Salvar permissões</Button></div></details>; })}</div>
  </Card>;
}
