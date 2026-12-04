'use client';
import { LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Dropdown } from '@/components/ui/Dropdown';
import { useAuth } from '@/features/auth/AuthProvider';

export function UserProfileMenu() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const initials = (user?.name ?? 'U').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase();
  return <Dropdown
    trigger={<button className="flex items-center gap-2 rounded-md p-1 hover:bg-surface-muted focus-ring" aria-label="Menu do usuário"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">{initials}</span><span className="hidden text-sm font-medium sm:block">{user?.name}</span></button>}
    items={[
      { label: 'Configurações', onClick: () => router.push('/settings') },
      { label: 'Sair', danger: true, onClick: async () => { await logout(); router.push('/login'); } }
    ]} />;
}
