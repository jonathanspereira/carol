'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PauseCircle, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';

interface StoreStatus { paused: boolean; pausedAt: string | null; pausedBy: string | null; reason: string | null; }

export function StorePauseControl() {
  const { hasPermission } = useAuth();
  const qc = useQueryClient();
  const { success, error } = useToast();
  const [modalOpen, setModalOpen] = useState(false);
  const [reason, setReason] = useState('');
  const allowed = hasPermission('settings.manage');
  const { data } = useQuery({
    queryKey: ['store-status'],
    queryFn: () => api.get<StoreStatus>('/settings/store-status'),
    enabled: allowed,
    refetchInterval: 60000,
  });
  const mutation = useMutation({
    mutationFn: (payload: { paused: boolean; reason?: string }) => api.patch<StoreStatus>('/settings/store-status', payload),
    onSuccess: (next) => {
      qc.setQueryData(['store-status'], next);
      qc.invalidateQueries({ queryKey: ['store-status'] });
      setModalOpen(false);
      setReason('');
      success(next.paused ? 'Loja pausada. Novos pedidos online foram bloqueados.' : 'Loja reaberta. O recebimento de pedidos online foi liberado.');
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível alterar o status da loja'),
  });

  if (!allowed || !data) return null;

  return <>
    <div className="flex items-center gap-1.5">
      <span className={`hidden rounded-full px-2 py-1 text-[10px] font-semibold sm:inline ${data.paused ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
        {data.paused ? 'Loja pausada' : 'Loja aberta'}
      </span>
      {data.paused ? (
        <Button size="sm" variant="success" loading={mutation.isPending} onClick={() => mutation.mutate({ paused: false })}>
          <PlayCircle className="h-4 w-4" /> Reabrir loja
        </Button>
      ) : (
        <Button size="sm" variant="outline" loading={mutation.isPending} onClick={() => setModalOpen(true)}>
          <PauseCircle className="h-4 w-4" /> Pausar loja
        </Button>
      )}
    </div>
    <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Pausar recebimento de pedidos" footer={<><Button variant="outline" disabled={mutation.isPending} onClick={() => setModalOpen(false)}>Cancelar</Button><Button variant="danger" loading={mutation.isPending} onClick={() => mutation.mutate({ paused: true, reason: reason.trim() || undefined })}>Pausar loja</Button></>}>
      <div className="space-y-3">
        <p className="text-sm text-ink-muted">O cardápio continuará disponível para consulta, mas novos pedidos online serão bloqueados. Os pedidos já recebidos não serão alterados.</p>
        <Input label="Motivo (opcional)" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Ex.: alta demanda, falta de insumos..." />
      </div>
    </Modal>
  </>;
}
