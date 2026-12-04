'use client';
import { Bell } from 'lucide-react';
import { Popover } from '@/components/ui/Popover';
export function NotificationCenter() {
  return <Popover trigger={<button className="relative rounded p-2 text-ink-muted hover:bg-surface-muted focus-ring" aria-label="Notificações"><Bell className="h-5 w-5" /></button>}>
    <div className="w-64"><p className="text-sm font-medium">Notificações</p><p className="mt-2 text-xs text-ink-muted">Sem notificações no momento.</p></div>
  </Popover>;
}
