'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { formatCurrency } from '@/lib/format';

interface CostSettings {
  desiredMonthlyProLabore: number | string;
  monthlyWorkingHours: number | string;
  fixedCostAllocationPercent: number | string;
  taxRatePercent: number | string;
  defaultProfitMarginPercent: number | string;
}
export function PricingSettings() {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const { data } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<CostSettings>('/settings') });
  const [proLabore, setProLabore] = useState('0');
  const [hours, setHours] = useState('220');
  const [fixed, setFixed] = useState('0');
  const [tax, setTax] = useState('0');
  const [margin, setMargin] = useState('30');
  useEffect(() => {
    if (!data) return;
    setProLabore(String(data.desiredMonthlyProLabore ?? 0));
    setHours(String(data.monthlyWorkingHours ?? 220));
    setFixed(String(data.fixedCostAllocationPercent ?? 0));
    setTax(String(data.taxRatePercent ?? 0));
    setMargin(String(data.defaultProfitMarginPercent ?? 30));
  }, [data]);
  const hourly = Number(hours) > 0 ? Number(proLabore) / Number(hours) : 0;
  const save = useMutation({
    mutationFn: () => api.patch('/settings', {
      desiredMonthlyProLabore: Number(proLabore),
      monthlyWorkingHours: Number(hours),
      fixedCostAllocationPercent: Number(fixed),
      taxRatePercent: Number(tax),
      defaultProfitMarginPercent: Number(margin),
    }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ['settings'] }); success('Configurações de precificação salvas.'); },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível salvar as configurações.'),
  });
  return <div className="space-y-4">
    <Card title="Mão de obra e pró-labore">
      <p className="mb-3 text-sm text-ink-muted">Informe o pró-labore mensal desejado e as horas trabalhadas no mês. O CAROL calcula o valor da hora automaticamente.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Pró-labore mensal (R$)" type="number" min="0" step="0.01" value={proLabore} onChange={(e) => setProLabore(e.target.value)} />
        <Input label="Horas trabalhadas por mês" type="number" min="0.01" step="0.5" value={hours} onChange={(e) => setHours(e.target.value)} />
      </div>
      <p className="mt-3 rounded-md bg-surface-muted p-3 text-sm">Valor calculado por hora: <strong>{formatCurrency(hourly)}</strong></p>
    </Card>
    <Card title="Percentuais aplicados ao preço de venda">
      <p className="mb-3 text-sm text-ink-muted">Esses percentuais entram na formação do preço e nos indicadores de cada venda.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Despesas fixas (%)" type="number" min="0" step="0.01" value={fixed} onChange={(e) => setFixed(e.target.value)} />
        <Input label="Impostos (%)" type="number" min="0" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} />
        <Input label="Margem de lucro desejada (%)" type="number" min="0" max="99.99" step="0.01" value={margin} onChange={(e) => setMargin(e.target.value)} />
      </div>
    </Card>
    <div className="flex justify-end"><Button loading={save.isPending} onClick={() => {
      if (Number(hours) <= 0 || [proLabore, hours, fixed, tax, margin].some((v) => !Number.isFinite(Number(v)) || Number(v) < 0)) {
        error('Informe valores válidos. As horas mensais devem ser maiores que zero.'); return;
      }
      if (Number(fixed) + Number(tax) + Number(margin) >= 100) { error('A soma de despesas fixas, impostos e margem deve ser menor que 100%.'); return; }
      save.mutate();
    }}>Salvar configurações</Button></div>
  </div>;
}
