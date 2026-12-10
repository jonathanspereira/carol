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

interface BusinessHourRow { day: number; open: string; close: string; enabled: boolean; breakOpen?: string; breakClose?: string; }
const DAY_NAMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const DEFAULT_HOURS: BusinessHourRow[] = DAY_NAMES.map((_, day) => ({ day, open: '08:00', close: '22:00', enabled: true }));

function parseHours(raw: unknown): BusinessHourRow[] { if (!Array.isArray(raw) || !raw.length) return DEFAULT_HOURS.map((h) => ({ ...h, enabled: false })); const byDay = new Map(raw.map((h) => [Number((h as BusinessHourRow).day), h as BusinessHourRow])); return DAY_NAMES.map((_, day) => { const f = byDay.get(day); return f ? { day, open: f.open || '08:00', close: f.close || '22:00', enabled: f.enabled !== false, breakOpen: f.breakOpen ?? '', breakClose: f.breakClose ?? '' } : { day, open: '08:00', close: '22:00', enabled: false, breakOpen: '', breakClose: '' }; }); }
function parseClosed(raw: unknown): string[] { return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []; }

export function StoreHours() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('settings.manage');
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<{ businessHoursJson?: unknown; closedDatesJson?: unknown; timezone?: string }>('/settings') });
  const [hours, setHours] = useState<BusinessHourRow[]>(DEFAULT_HOURS); const [closedDates, setClosedDates] = useState<string[]>([]); const [newClosed, setNewClosed] = useState(''); const [validationError, setValidationError] = useState<string | null>(null);
  useEffect(() => { if (data) { setHours(parseHours(data.businessHoursJson)); setClosedDates(parseClosed(data.closedDatesJson)); } }, [data]);

  const save = useMutation({ mutationFn: (payload: Record<string, unknown>) => api.patch('/settings', payload), onSuccess: () => { success('Horários salvos!'); qc.invalidateQueries({ queryKey: ['settings'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar horários') });

  const update = (idx: number, patch: Partial<BusinessHourRow>) => setHours((arr) => arr.map((x, i) => (i === idx ? { ...x, ...patch } : x)));

  const onSubmit = (e: React.FormEvent) => { e.preventDefault(); setValidationError(null); save.mutate({ businessHoursJson: hours, closedDatesJson: closedDates }); };
  const addClosed = () => { if (!newClosed) return; if (closedDates.includes(newClosed)) { setValidationError('Data já adicionada.'); return; } setClosedDates((d) => [...d, newClosed].sort()); setNewClosed(''); setValidationError(null); };
  const removeClosed = (d: string) => setClosedDates((arr) => arr.filter((x) => x !== d));

  if (isLoading) return <LoadingState />; if (isError) return <ErrorState onRetry={() => refetch()} />;

  return <form onSubmit={onSubmit} className="space-y-4">
    {validationError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
    <Card title={`Horários de funcionamento (${data?.timezone ?? 'America/Recife'})`}>
      <div className="space-y-2">
        {hours.map((row, idx) => <div key={row.day} className="grid grid-cols-1 items-center gap-3 rounded-lg border border-line bg-surface-subtle p-3 sm:grid-cols-[180px_auto_1fr_1fr_1fr_1fr]">
          <span className="text-sm font-medium text-ink">{DAY_NAMES[row.day]}</span>
          <Switch label={row.enabled ? 'Aberto' : 'Fechado'} checked={row.enabled} onCheckedChange={(v) => update(idx, { enabled: v })} disabled={!canManage} />
          <Input label="Abertura" type="time" value={row.open} disabled={!row.enabled || !canManage} onChange={(e) => update(idx, { open: e.target.value })} />
          <Input label="Fechamento" type="time" value={row.close} disabled={!row.enabled || !canManage} onChange={(e) => update(idx, { close: e.target.value })} />
          <Input label="Pausa início" type="time" value={row.breakOpen ?? ''} disabled={!row.enabled || !canManage} onChange={(e) => update(idx, { breakOpen: e.target.value })} />
          <Input label="Pausa fim" type="time" value={row.breakClose ?? ''} disabled={!row.enabled || !canManage} onChange={(e) => update(idx, { breakClose: e.target.value })} />
        </div>)}
      </div>
      <p className="mt-3 text-xs text-ink-muted">Horários por dia + um intervalo (pausa) opcional por dia. Fechamentos temporários e feriados abaixo.</p>
    </Card>
    <Card title="Fechamentos temporários e feriados">
      <div className="flex flex-wrap items-end gap-2"><div className="w-44"><Input label="Data fechada" type="date" value={newClosed} onChange={(e) => setNewClosed(e.target.value)} disabled={!canManage} /></div><Button type="button" variant="outline" size="sm" onClick={addClosed} disabled={!canManage || !newClosed}>Adicionar data</Button></div>
      {closedDates.length === 0 ? <p className="mt-3 text-xs text-ink-muted">Nenhum fechamento temporário.</p> : <ul className="mt-3 space-y-1">{closedDates.map((d) => <li key={d} className="flex items-center justify-between rounded-md border border-line px-3 py-1.5 text-sm"><span>{d}</span><button type="button" className="text-danger hover:underline" onClick={() => removeClosed(d)} disabled={!canManage} aria-label={`Remover ${d}`}>Remover</button></li>)}</ul>}
    </Card>
    {canManage && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Salvar horários</Button></div>}
  </form>;
}
