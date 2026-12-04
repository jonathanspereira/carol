'use client';
import { useState } from 'react';
import { Menu } from 'lucide-react';
import { CashRegisterStatus } from './CashRegisterStatus';
import { GlobalNewOrderButton } from './GlobalNewOrderButton';
import { NotificationCenter } from './NotificationCenter';
import { UserProfileMenu } from './UserProfileMenu';
import { useAuth } from '@/features/auth/AuthProvider';
import { Building2 } from 'lucide-react';

export function AppHeader({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const { user } = useAuth();
  return <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4">
    <div className="flex items-center gap-3">
      <button onClick={onToggleSidebar} className="rounded p-1 text-ink-muted hover:bg-surface-muted focus-ring md:hidden" aria-label="Menu"><Menu className="h-5 w-5" /></button>
      <span className="hidden items-center gap-1 text-sm font-medium text-ink-muted sm:flex"><Building2 className="h-4 w-4" />{user?.name ? 'Empresa' : 'CAROL'}</span>
    </div>
    <div className="flex items-center gap-2 md:gap-3"><CashRegisterStatus /><GlobalNewOrderButton /><NotificationCenter /><UserProfileMenu /></div>
  </header>;
}
