'use client';
import Link from 'next/link';
import { ExternalLink, Store, Copy } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';

interface PublicMenuSettings { publicMenuEnabled?: boolean; acceptingPublicOrders?: boolean; publicMenuSlug?: string | null; }

export async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return; }
  const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
}

/** Public store menu link; sits immediately below "Abrir Caixa". */
export function PublicMenuLink({ collapsed }: { collapsed?: boolean }) {
  const { data } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<PublicMenuSettings>('/settings'), refetchInterval: 30000 });
  const { success, error } = useToast();
  const slug = (data?.publicMenuSlug ?? '').trim();
  const published = !!slug && data?.publicMenuEnabled !== false;
  const label = published ? 'Cardápio público' : 'Cardápio (não publicado)';
  // actual PUBLIC url; never copy internal app url
  const publicUrl = slug
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/cardapio/${encodeURIComponent(slug)}`
    : '';
  const href = slug ? `/cardapio/${encodeURIComponent(slug)}` : '/menu-settings';

  const copyPublicMenuLink = async () => {
    if (!publicUrl || !published) { error('Configure e publique o cardápio da loja antes de copiar o link.'); return; }
    try { await copyTextToClipboard(publicUrl); success('Link copiado com sucesso!'); }
    catch { error('Não foi possível copiar. Verifique permissões do navegador.'); }
  };

  return (
    <div className={cn('mb-1 flex items-center gap-1', collapsed && 'justify-center')}>
      <Link href={href} target={slug ? '_blank' : undefined} rel={slug ? 'noreferrer' : undefined} title={label} aria-label={label}
        className={cn('flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-ink-muted transition hover:bg-surface-muted hover:text-ink', collapsed && 'flex-none justify-center px-2', !published && 'text-ink-subtle')}>
        {published ? <ExternalLink className="h-4 w-4 shrink-0" /> : <Store className="h-4 w-4 shrink-0" />}{!collapsed && <span className="truncate">Cardápio público</span>}
      </Link>
      <button type="button" onClick={copyPublicMenuLink} title={published ? 'Copiar link' : 'Cardápio não configurado'} aria-label="Copiar link do cardápio público"
        className="shrink-0 rounded-md p-2 text-ink-muted transition hover:bg-surface-muted hover:text-ink">
        <Copy className="h-4 w-4" />
      </button>
    </div>
  );
}
