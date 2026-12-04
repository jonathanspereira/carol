'use client';
import { useState } from 'react';
import { AppSidebar } from './AppSidebar';
import { AppHeader } from './AppHeader';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return <div className="flex min-h-screen">
    <AppSidebar open={open} onClose={() => setOpen(false)} />
    <div className="flex min-w-0 flex-1 flex-col"><AppHeader onToggleSidebar={() => setOpen((o) => !o)} /><main className="flex-1">{children}</main></div>
  </div>;
}
