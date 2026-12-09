'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { APP_NAME, APP_TAGLINE } from '@/config';
import { NAV_ITEMS } from './nav';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { CashActionLink } from './CashActionLink';
import { PublicMenuLink } from './PublicMenuLink';

export function AppSidebar({ open, onClose, collapsed, onToggleCollapsed }: { open: boolean; onClose: () => void; collapsed: boolean; onToggleCollapsed: () => void }) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.permission || hasPermission(i.permission));
  return <>
    {open && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={onClose} />}
    <aside className={cn('fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-white transition-all md:static md:translate-x-0', collapsed ? 'md:w-16' : 'md:w-60', 'w-60', open ? 'translate-x-0' : '-translate-x-full')}>
      <div className={cn('flex h-14 items-center gap-2 border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">C</span>
        {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-none">Carol</p><p className="truncate text-[10px] text-ink-muted">{APP_TAGLINE}</p></div>}
        {/* collapse icon NEXT TO sidebar name */}
        <button onClick={onToggleCollapsed} className="shrink-0 rounded p-1 text-ink-muted hover:bg-surface-muted" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir' : 'Recolher'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {/* Abrir Caixa ABOVE Painel */}
        <CashActionLink collapsed={collapsed} />
        {/* Public store menu link immediately below Abrir Caixa */}
        <PublicMenuLink collapsed={collapsed} />
        {items.map((it) => { const active = pathname === it.href || pathname.startsWith(it.href + '/'); const Icon = it.icon; return <Link key={it.href} href={it.href} onClick={onClose} title={collapsed ? it.label : undefined} className={cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium', active ? 'bg-brand-50 text-brand-700' : 'text-ink-muted hover:bg-surface-muted hover:text-ink', collapsed && 'justify-center px-0')}><Icon className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">{it.label}</span>}</Link>; })}
      </nav>
    </aside>
  </>;
}
