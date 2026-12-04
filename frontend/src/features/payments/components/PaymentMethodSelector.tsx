'use client';
import { Select } from '@/components/ui/Select';
export const PAYMENT_METHODS = [
  { value: 'PIX', label: 'PIX' }, { value: 'CASH', label: 'Dinheiro' }, { value: 'DEBIT_CARD', label: 'Cartão de débito' }, { value: 'CREDIT_CARD', label: 'Cartão de crédito' }
];
export function PaymentMethodSelector({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Select label="Forma de pagamento" value={value} onChange={(e) => onChange(e.target.value)} options={PAYMENT_METHODS} />;
}
