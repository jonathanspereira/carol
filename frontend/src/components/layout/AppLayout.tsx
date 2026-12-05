'use client';
import { useState } from 'react';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';
import { HeaderProvider } from './HeaderContext';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);       // mobile drawer
  const [collapsed, setCollapsed] = useState(false); // desktop collapsed sidebar
  return <HeaderProvider>
    <div className="flex min-h-screen">
      <AppSidebar open={open} onClose={() => setOpen(false)} collapsed={collapsed} onToggleCollapsed={() => setCollapsed((c) => !c)} />
      <div className="flex min-w-0 flex-1 flex-col"><AppHeader onToggleSidebar={() => setOpen((o) => !o)} /><main className="flex-1">{children}</main></div>
    </div>
  </HeaderProvider>;
}
