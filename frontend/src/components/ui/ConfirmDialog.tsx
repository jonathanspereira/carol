'use client';
import { Modal } from './Modal';
import { Button } from './Button';
export interface ConfirmDialogProps { open: boolean; title?: string; message: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void; loading?: boolean; danger?: boolean; }
export function ConfirmDialog({ open, title = 'Confirmar', message, confirmLabel = 'Confirmar', onConfirm, onCancel, loading, danger }: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} footer={<>
      <Button variant="outline" onClick={onCancel} disabled={loading}>Cancelar</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
    </>}>
      <p className="text-sm text-ink">{message}</p>
    </Modal>
  );
}
