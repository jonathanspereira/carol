'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { APP_NAME, APP_TAGLINE } from '@/config';
import { NAV_ITEMS } from './nav';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';

export function AppSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.permission || hasPermission(i.permission));
  return <>
    {open && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={onClose} />}
    <aside className={cn('fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-line bg-white transition-transform md:static md:translate-x-0', open ? 'translate-x-0' : '-translate-x-full')}>
      <div className="flex h-14 items-center gap-2 border-b border-line px-4"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white font-bold">C</span><div><p className="text-sm font-semibold leading-none">{APP_NAME}</p><p className="text-[10px] text-ink-muted">{APP_TAGLINE}</p></div></div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {items.map((it) => { const active = pathname === it.href || pathname.startsWith(it.href + '/'); const Icon = it.icon; return <Link key={it.href} href={it.href} onClick={onClose} className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium', active ? 'bg-brand-50 text-brand-700' : 'text-ink-muted hover:bg-surface-muted hover:text-ink')}><Icon className="h-4 w-4" />{it.label}</Link>; })}
      </nav>
    </aside>
  </>;
}
