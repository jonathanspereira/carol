'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { PaymentMethodSelector } from './components/PaymentMethodSelector';

export function PaymentForm({ remaining, onSubmit, submitting }: { remaining: number; onSubmit: (data: Record<string, unknown>) => void; submitting?: boolean }) {
  const [method, setMethod] = useState('PIX'); const [amount, setAmount] = useState(String(remaining)); const [installments, setInstallments] = useState(1);
  const isCard = method === 'CREDIT_CARD' || method === 'DEBIT_CARD';
  return <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSubmit({ method, amount: Number(amount.replace(',', '.')), installments: isCard ? installments : 1, cardType: method === 'CREDIT_CARD' ? 'CREDIT' : method === 'DEBIT_CARD' ? 'DEBIT' : 'NOT_APPLICABLE', confirmed: method !== 'PIX' }); }}>
    <PaymentMethodSelector value={method} onChange={setMethod} />
    <Input label="Valor (R$)" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
    {method === 'CREDIT_CARD' && <Select label="Parcelas" value={String(installments)} onChange={(e) => setInstallments(Number(e.target.value))} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />}
    <p className="text-xs text-ink-muted">Restante: {remaining.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
    <Button type="submit" className="w-full" loading={submitting}>{method === 'PIX' ? 'Registrar PIX' : 'Registrar pagamento'}</Button>
  </form>;
}
