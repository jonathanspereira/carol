'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { HeaderProvider } from './HeaderContext';
import { useAuth } from '@/features/auth/AuthProvider';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);       // mobile drawer
  const [collapsed, setCollapsed] = useState(false); // desktop collapsed sidebar
  const router = useRouter();
  const { hasPermission } = useAuth();

  useEffect(() => {
    const handleGlobalShortcut = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !hasPermission('orders.create')) return;

      // Let an already-open dialog handle Escape first (normally to close itself).
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      event.preventDefault();
      router.push(`/orders?new=1&shortcut=${Date.now()}`);
    };

    document.addEventListener('keydown', handleGlobalShortcut);
    return () => document.removeEventListener('keydown', handleGlobalShortcut);
  }, [hasPermission, router]);

  return <HeaderProvider>
    <div className="flex min-h-screen">
      <AppSidebar open={open} onClose={() => setOpen(false)} collapsed={collapsed} onToggleCollapsed={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col"><AppHeader onToggleSidebar={() => setOpen((o) => !o)} /><main className="flex-1">{children}</main></div>
    </div>
  </HeaderProvider>;
}
