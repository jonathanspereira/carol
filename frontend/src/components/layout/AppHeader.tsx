'use client';
import { useMemo } from 'react';
import { Menu, Building2 } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { CashRegisterStatus } from './CashRegisterStatus';
import { GlobalNewOrderButton } from './GlobalNewOrderButton';
import { NotificationCenter } from './NotificationCenter';
import { UserProfileMenu } from './UserProfileMenu';
import { useHeaderCtx } from './HeaderContext';
import { NewProductAction } from './page-actions';
import { NAV_ITEMS } from './nav';

// Per-page primary action (each page shows a DIFFERENT button). Page can override via useSetPageHeader.
const PAGE_ACTIONS: Record<string, React.ReactNode> = {
  '/products': <NewProductAction />,
};

function deriveTitle(pathname: string): string {
  const item = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(i.href + '/'));
  if (item) return item.label;
  return 'CAROL';
}

export function AppHeader({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const pathname = usePathname();
  const { state } = useHeaderCtx();
  const title = state.title ?? deriveTitle(pathname);
  const action = useMemo(() => state.action ?? PAGE_ACTIONS[pathname] ?? null, [state.action, pathname]);
  return <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-white px-4">
    <div className="flex min-w-0 items-center gap-3">
      <button onClick={onToggleSidebar} className="rounded p-1 text-ink-muted hover:bg-surface-muted md:hidden" aria-label="Menu"><Menu className="h-5 w-5" /></button>
      <span className="flex shrink-0 items-center gap-1 text-ink-subtle" aria-hidden><Building2 className="h-4 w-4" /></span>
      <h1 className="truncate text-base font-semibold text-ink">{title}</h1>
      {state.headerSearch ? <div className="hidden w-64 md:block">{state.headerSearch}</div> : null}
    </div>
    <div className="flex items-center gap-2 md:gap-3">
      {action}
      {/* badge de caixa aberto/fechado SEMPRE em todas as telas */}
      <CashRegisterStatus />
      {/* + NOVO PEDIDO global em toda tela autenticada */}
      <GlobalNewOrderButton />
      <NotificationCenter />
      <UserProfileMenu />
    </div>
  </header>;
}
