'use client';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
export function CashOpeningForm() {
  const [openingBalance, setOpeningBalance] = useState('0');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const { success, error } = useToast();
  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/cash-register/open', { openingBalance: Number(openingBalance.replace(',', '.')) });
      success('Caixa aberto');
      qc.invalidateQueries({ queryKey: ['cash-current'] });
    } catch (e) {
      error(e instanceof Error ? e.message : 'Erro');
    } finally {
      setBusy(false);
    }
  };
  return <div className="space-y-3">
    <Input label="Saldo inicial (R$)" type="number" step="0.01" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} />
    <Button className="w-full" loading={busy} onClick={submit}>Abrir caixa</Button>
  </div>;
}
