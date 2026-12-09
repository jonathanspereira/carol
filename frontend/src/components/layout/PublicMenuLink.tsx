'use client';
import Link from 'next/link';
import { ExternalLink, Store } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

interface PublicMenuSettings { publicMenuEnabled?: boolean; acceptingPublicOrders?: boolean; publicMenuSlug?: string | null; }

/** Public store menu link; sits immediately below "Abrir Caixa". */
export function PublicMenuLink({ collapsed }: { collapsed?: boolean }) {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<PublicMenuSettings>('/settings'), refetchInterval: 30000 });
  const slug = (data?.publicMenuSlug ?? '').trim();
  const published = !!slug && data?.publicMenuEnabled !== false;
  const label = published ? 'Cardápio público' : 'Cardápio (não publicado)';
  const href = slug ? `/cardapio/${encodeURIComponent(slug)}` : '/menu-settings';
  return (
    <Link href={href} target={slug ? '_blank' : undefined} rel={slug ? 'noreferrer' : undefined} title={label} aria-label={label}
      className={cn('mb-1 flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition hover:bg-surface-muted hover:text-ink', collapsed && 'justify-center px-0', !published && 'text-ink-subtle')}>
      {published ? <ExternalLink className="h-4 w-4 shrink-0" /> : <Store className="h-4 w-4 shrink-0" />}{!collapsed && <span className="truncate">Cardápio público</span>}
    </Link>
  );
}
