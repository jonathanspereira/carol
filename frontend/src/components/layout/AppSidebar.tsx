'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, ChevronDown } from 'lucide-react';
import { APP_TAGLINE } from '@/config';
import { NAV_ITEMS } from './nav';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/cn';
import { CashActionLink } from './CashActionLink';
import { PublicMenuLink } from './PublicMenuLink';

export function AppSidebar({ open, onClose, collapsed, onToggleCollapsed }: { open: boolean; onClose: () => void; collapsed: boolean; onToggleCollapsed: () => void }) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();
  const items = NAV_ITEMS.filter((i) => !i.permission || hasPermission(i.permission));
  const [expanded, setExpanded] = useState<string[]>([]);
  const toggle = (href: string) => setExpanded((current) => current.includes(href) ? current.filter((v) => v !== href) : [...current, href]);

  return <>
    {open && <div className="fixed inset-0 z-40 bg-black/30 md:hidden" onClick={onClose} />}
    <aside className={cn('fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-white transition-all md:static md:translate-x-0', collapsed ? 'md:w-16' : 'md:w-60', 'w-60', open ? 'translate-x-0' : '-translate-x-full')}>
      <div className={cn('flex h-14 items-center gap-2 border-b border-line', collapsed ? 'justify-center px-2' : 'px-4')}>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-bold text-white">C</span>
        {!collapsed && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold leading-none">Carol</p><p className="truncate text-[10px] text-ink-muted">{APP_TAGLINE}</p></div>}
        <button onClick={onToggleCollapsed} className="shrink-0 rounded p-1 text-ink-muted hover:bg-surface-muted" aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir' : 'Recolher'}>
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        <CashActionLink collapsed={collapsed} />
        <PublicMenuLink collapsed={collapsed} />
        {items.map((it) => {
          const active = pathname === it.href || pathname.startsWith(it.href + '/');
          const Icon = it.icon;
          const children = (it.children ?? []).filter((child) => !child.permission || hasPermission(child.permission));
          const childRouteActive = children.some((child) => pathname === child.href.split('?')[0] || pathname.startsWith(child.href.split('?')[0] + '/'));
          const isExpanded = expanded.includes(it.href) || active || childRouteActive;
          return <div key={it.href} className="space-y-1">
            <div className={cn('flex items-center rounded-md text-sm font-medium', active ? 'bg-brand-50 text-brand-700' : 'text-ink-muted hover:bg-surface-muted hover:text-ink')}>
              <Link href={it.href} onClick={onClose} title={collapsed ? it.label : undefined} className={cn('flex min-w-0 flex-1 items-center gap-3 px-3 py-2', collapsed && 'justify-center px-0')}>
                <Icon className="h-4 w-4 shrink-0" />{!collapsed && <span className="truncate">{it.label}</span>}
              </Link>
              {!collapsed && children.length > 0 && <button type="button" onClick={() => toggle(it.href)} aria-label={isExpanded ? 'Recolher submenu' : 'Expandir submenu'} className="px-2 py-2"><ChevronDown className={cn('h-4 w-4 transition-transform', isExpanded && 'rotate-180')} /></button>}
            </div>
            {!collapsed && isExpanded && children.length > 0 && <div className="ml-5 space-y-1 border-l border-line pl-3">{children.map((child, index) => {
              const childPath = child.href.split('?')[0];
              const childActive = pathname === childPath || (childPath !== it.href && pathname.startsWith(childPath + '/'));
              return <Link key={child.label + index} href={child.href} onClick={onClose} className={cn('block rounded px-2 py-1.5 text-xs', childActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-ink-muted hover:bg-surface-muted hover:text-ink')}>{child.label}</Link>;
            })}</div>}
          </div>;
        })}
      </nav>
    </aside>
  </>;
}
