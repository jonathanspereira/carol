'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';

interface DeliveryArea { name: string; fee: number }

interface SettingsPayload {
  deliveryEnabled?: boolean; pickupEnabled?: boolean; minimumOrderAmount?: string | number; defaultDeliveryFee?: string | number;
  freeDeliveryThreshold?: string | number | null; estimatedPrepMinutes?: number | string; deliveryAreasJson?: unknown; acceptingPublicOrders?: boolean;
}

function parseAreas(raw: unknown): DeliveryArea[] { if (!Array.isArray(raw)) return []; return raw.map((a) => ({ name: String((a as DeliveryArea).name ?? ''), fee: Number((a as DeliveryArea).fee ?? 0) || 0 })); }

export function StoreDelivery() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('settings.manage');
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<SettingsPayload>('/settings') });
  const [deliveryEnabled, setDeliveryEnabled] = useState(true); const [pickupEnabled, setPickupEnabled] = useState(true);
  const [minimumOrderAmount, setMinimumOrderAmount] = useState('0'); const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('0'); const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState(''); const [estimatedPrepMinutes, setEstimatedPrepMinutes] = useState('30');
  const [areas, setAreas] = useState<DeliveryArea[]>([]); const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => { if (!data) return; setDeliveryEnabled(data.deliveryEnabled !== false); setPickupEnabled(data.pickupEnabled !== false); setMinimumOrderAmount(String(data.minimumOrderAmount ?? '0')); setDefaultDeliveryFee(String(data.defaultDeliveryFee ?? '0')); setFreeDeliveryThreshold(data.freeDeliveryThreshold != null ? String(data.freeDeliveryThreshold) : ''); setEstimatedPrepMinutes(String(data.estimatedPrepMinutes ?? 30)); setAreas(parseAreas(data.deliveryAreasJson)); }, [data]);

  const save = useMutation({ mutationFn: (payload: Record<string, unknown>) => api.patch('/settings', payload), onSuccess: () => { success('Entrega salva!'); setValidationError(null); qc.invalidateQueries({ queryKey: ['settings'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar entrega') });

  const num = (v: string) => { const n = Number(v.replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const addArea = () => setAreas((a) => [...a, { name: '', fee: 0 }]); const updateArea = (i: number, patch: Partial<DeliveryArea>) => setAreas((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x))); const removeArea = (i: number) => setAreas((a) => a.filter((_, j) => j !== i));

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setValidationError(null);
    const cleanAreas = areas.map((a) => ({ name: a.name.trim(), fee: Number(a.fee) || 0 })).filter((a) => a.name);
    const seen = new Set<string>(); for (const a of cleanAreas) { const k = a.name.toLowerCase(); if (seen.has(k)) { setValidationError(`Condomínio duplicado: ${a.name}`); return; } seen.add(k); if (a.fee < 0 || !Number.isFinite(a.fee)) { setValidationError(`Taxa inválida para o condomínio: ${a.name}`); return; } }
    if (!deliveryEnabled && !pickupEnabled) { setValidationError('Habilite ao menos entrega ou retirada.'); return; }
    save.mutate({ deliveryEnabled, pickupEnabled, minimumOrderAmount: num(minimumOrderAmount) || 0, defaultDeliveryFee: num(defaultDeliveryFee) || 0, freeDeliveryThreshold: freeDeliveryThreshold.trim() ? num(freeDeliveryThreshold) : null, estimatedPrepMinutes: Math.max(1, Number(estimatedPrepMinutes) || 30), deliveryAreasJson: cleanAreas });
  };

  if (isLoading) return <LoadingState />; if (isError) return <ErrorState onRetry={() => refetch()} />;

  return <form onSubmit={onSubmit} className="space-y-4">
    {validationError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
    <Card title="Entrega e retirada">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-6"><Switch label="Entrega habilitada" checked={deliveryEnabled} onCheckedChange={setDeliveryEnabled} disabled={!canManage} /><Switch label="Retirada habilitada" checked={pickupEnabled} onCheckedChange={setPickupEnabled} disabled={!canManage} /></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Taxa de entrega padrão (R$)" type="number" step="0.01" min={0} value={defaultDeliveryFee} onChange={(e) => setDefaultDeliveryFee(e.target.value)} disabled={!canManage} />
          <Input label="Frete grátis acima de (R$)" type="number" step="0.01" min={0} value={freeDeliveryThreshold} onChange={(e) => setFreeDeliveryThreshold(e.target.value)} placeholder="Opcional" disabled={!canManage} />
          <Input label="Pedido mínimo (R$)" type="number" step="0.01" min={0} value={minimumOrderAmount} onChange={(e) => setMinimumOrderAmount(e.target.value)} disabled={!canManage} />
          <Input label="Tempo estimado (min)" type="number" min={1} max={480} value={estimatedPrepMinutes} onChange={(e) => setEstimatedPrepMinutes(e.target.value)} disabled={!canManage} />
        </div>
      </div>
    </Card>
    <Card title="Condomínios atendidos">
      <p className="mb-3 text-xs text-ink-muted">Cadastre os condomínios onde a loja realiza entregas. O cliente selecionará um deles no cardápio e informará sua unidade. A taxa configurada será aplicada ao condomínio.</p>
      <div className="space-y-2">{areas.map((a, i) => <div key={i} className="grid grid-cols-[1fr_120px_auto] items-end gap-2"><Input label="Nome do condomínio" value={a.name} onChange={(e) => updateArea(i, { name: e.target.value })} disabled={!canManage} /><Input label="Taxa (R$)" type="number" step="0.01" min={0} value={String(a.fee)} onChange={(e) => updateArea(i, { fee: Number(e.target.value) || 0 })} disabled={!canManage} /><Button type="button" variant="ghost" size="sm" onClick={() => removeArea(i)} disabled={!canManage} aria-label="Remover área">Remover</Button></div>)}</div>
      <div className="mt-2"><Button type="button" variant="outline" size="sm" onClick={addArea} disabled={!canManage}>+ Adicionar área</Button></div>
    </Card>
    {canManage && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Salvar entrega</Button></div>}
  </form>;
}
