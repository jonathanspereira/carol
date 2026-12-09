'use client';
import { Bell, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { Popover } from '@/components/ui/Popover';
import { soundEnabled, setSoundEnabled } from '@/features/orders/useOrderNotifications';

export function NotificationCenter() {
  const [soundOn, setSoundOn] = useState(() => soundEnabled());
  return <Popover trigger={<button className="rounded p-2 text-ink-muted hover:bg-surface-muted" aria-label="Notificações"><Bell className="h-5 w-5" /></button>}>
    <div className="w-64">
      <p className="text-sm font-medium">Notificações</p>
      <p className="mt-2 text-xs text-ink-muted">Sem notificações no momento.</p>
      <label className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs">
        <button type="button" onClick={() => { const v = !soundOn; setSoundOn(v); setSoundEnabled(v); }} className="rounded p-1 hover:bg-surface-muted" aria-label={soundOn ? 'Desativar som' : 'Ativar som'} title={soundOn ? 'Som ativado' : 'Som desativado'}>
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
        Som de pedidos online
      </label>
    </div>
  </Popover>;
}
