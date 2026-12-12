'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Banknote, QrCode, Smartphone } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { Badge } from '@/components/ui/Badge';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';

const PAYMENT_OPTIONS = [
  { value: 'PIX', label: 'Pix', icon: QrCode },
  { value: 'CASH', label: 'Dinheiro', icon: Banknote },
  { value: 'CREDIT_CARD', label: 'Cartão de Crédito', icon: CreditCard },
  { value: 'DEBIT_CARD', label: 'Cartão de Débito', icon: Smartphone },
];

interface CardFeeRow { id: string; method: string; cardType: string; installments: number; percentageFee: string; fixedFee: string; active: boolean; }

interface Coupon { id: string; code: string; name?: string | null; type: 'VALUE' | 'PERCENT'; value: string; active: boolean; expiresAt?: string | null; }

function normalizePixKeyForSave(value: string): string {
  const key = value.trim();
  if (/^[\d.\-/\s]+$/.test(key)) {
    const digits = key.replace(/\D/g, '');
    if (digits.length === 11 || digits.length === 14) return digits;
  }
  return key;
}

function CouponManager() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManageCoupons = hasPermission('pricing.manage');
  const { data } = useQuery({ queryKey: ['coupons'], queryFn: () => api.get<Coupon[]>('/coupons').catch(() => [] as Coupon[]) });
  const [code, setCode] = useState(''); const [type, setType] = useState<'VALUE' | 'PERCENT'>('PERCENT'); const [value, setValue] = useState('10');
  const invalidate = () => qc.invalidateQueries({ queryKey: ['coupons'] });
  const create = useMutation({ mutationFn: () => api.post('/coupons', { code: code.trim().toUpperCase(), type, value: Number(value.replace(',', '.')) || 0, active: true }), onSuccess: () => { success('Cupom criado'); setCode(''); invalidate(); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const toggle = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch(`/coupons/${id}`, { active }), onSuccess: invalidate, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  const remove = useMutation({ mutationFn: (id: string) => api.delete(`/coupons/${id}`), onSuccess: invalidate, onError: (e) => error(e instanceof Error ? e.message : 'Erro') });
  if (!canManageCoupons) return null; const rows = data ?? [];
  return <Card title="Cupons de desconto">
    <div className="grid grid-cols-[1fr_100px_90px_auto] items-end gap-2"><Input label="Código" value={code} onChange={(e) => setCode(e.target.value)} placeholder="NATAL10" /><Select label="Tipo" value={type} onChange={(e) => setType(e.target.value as 'VALUE' | 'PERCENT')} options={[{ value: 'PERCENT', label: '%' }, { value: 'VALUE', label: 'R$' }]} /><Input label="Valor" type="number" value={value} onChange={(e) => setValue(e.target.value)} /><Button type="button" size="sm" loading={create.isPending} disabled={!code.trim()} onClick={() => create.mutate()}>Criar</Button></div>
    {rows.length > 0 && <ul className="mt-3 space-y-1">{rows.map((c) => <li key={c.id} className="flex items-center justify-between rounded-md border border-line px-3 py-1.5 text-sm"><span>{c.code} · {c.type === 'PERCENT' ? `${c.value}%` : `R$ ${c.value}`}</span><div className="flex items-center gap-1"><Switch checked={c.active} onCheckedChange={(v) => toggle.mutate({ id: c.id, active: v })} /><Button type="button" variant="ghost" size="sm" onClick={() => remove.mutate(c.id)}>Remover</Button></div></li>)}</ul>}
  </Card>;
}

export function StorePayment() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('settings.manage');
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<{ paymentMethodsJson?: string[] | null; pixKey?: string | null; pixMerchantName?: string | null; pixMerchantCity?: string | null }>('/settings') });
  const [methods, setMethods] = useState<string[]>(['PIX', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD']); const [pixKey, setPixKey] = useState(''); const [pixMerchantName, setPixMerchantName] = useState(''); const [pixMerchantCity, setPixMerchantCity] = useState(''); const [validationError, setValidationError] = useState<string | null>(null);

  const cardFeesQuery = useQuery({ queryKey: ['card-fees'], queryFn: () => api.get<CardFeeRow[]>('/settings/card-fees').catch(() => [] as CardFeeRow[]), enabled: canManage });
  const [feeDrafts, setFeeDrafts] = useState<Record<string, { percentageFee: string; fixedFee: string; active: boolean }>>({});
  const [newFeeMethod, setNewFeeMethod] = useState<'DEBIT_CARD' | 'CREDIT_CARD'>('DEBIT_CARD');
  const [newFeeInstallments, setNewFeeInstallments] = useState('1');
  const [newFeePercentage, setNewFeePercentage] = useState('');
  const [newFeeFixed, setNewFeeFixed] = useState('0');
  const feeRows = cardFeesQuery.data ?? [];

  useEffect(() => { setPixKey(data?.pixKey ?? ''); setPixMerchantName(data?.pixMerchantName ?? ''); setPixMerchantCity(data?.pixMerchantCity ?? ''); }, [data]);
  useEffect(() => { const m = Array.isArray(data?.paymentMethodsJson) && data.paymentMethodsJson.length ? data.paymentMethodsJson : ['PIX', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD']; setMethods(m); }, [data]);
  useEffect(() => { const rows = cardFeesQuery.data ?? []; const d: Record<string, { percentageFee: string; fixedFee: string; active: boolean }> = {}; for (const r of rows) d[r.id] = { percentageFee: String(r.percentageFee ?? '0'), fixedFee: String(r.fixedFee ?? '0'), active: r.active !== false }; setFeeDrafts(d); }, [cardFeesQuery.data]);

  const save = useMutation({ mutationFn: (payload: Record<string, unknown>) => api.patch('/settings', payload), onSuccess: () => { success('Pagamento salvo!'); setValidationError(null); qc.invalidateQueries({ queryKey: ['settings'] }); }, onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar pagamento') });
  const toggle = (m: string) => setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));

  const onSubmit = (e: React.FormEvent) => { e.preventDefault(); if (!methods.length) { setValidationError('Selecione ao menos uma forma de pagamento.'); return; } setValidationError(null); if (methods.includes('PIX') && (!pixKey.trim() || !pixMerchantName.trim() || !pixMerchantCity.trim())) { setValidationError('Para receber Pix pelo cardápio, informe a chave, o nome do titular e a cidade.'); return; } save.mutate({ paymentMethodsJson: methods, pixKey: normalizePixKeyForSave(pixKey) || null, pixMerchantName: pixMerchantName.trim() || null, pixMerchantCity: pixMerchantCity.trim() || null }); };

  const createFee = useMutation({
    mutationFn: () => {
      const installments = newFeeMethod === 'DEBIT_CARD' ? 1 : Number(newFeeInstallments);
      const percentageFee = Number(newFeePercentage.replace(',', '.'));
      const fixedFee = Number(newFeeFixed.replace(',', '.')) || 0;
      if (!Number.isInteger(installments) || installments < 1 || installments > 12) throw new Error('Informe de 1 a 12 parcelas.');
      if (!Number.isFinite(percentageFee) || percentageFee < 0 || !Number.isFinite(fixedFee) || fixedFee < 0) throw new Error('Informe taxas válidas e não negativas.');
      if (feeRows.some((row) => row.method === newFeeMethod && row.installments === installments)) throw new Error('Já existe uma regra para essa forma de pagamento e quantidade de parcelas.');
      return api.put('/settings/card-fees', {
        method: newFeeMethod,
        cardType: newFeeMethod === 'DEBIT_CARD' ? 'DEBIT' : 'CREDIT',
        installments,
        percentageFee,
        fixedFee,
        active: true,
      });
    },
    onSuccess: () => {
      success('Taxa de cartão cadastrada!');
      setNewFeePercentage('');
      setNewFeeFixed('0');
      qc.invalidateQueries({ queryKey: ['card-fees'] });
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível cadastrar a taxa'),
  });

  const saveFeeRow = async (row: CardFeeRow) => { const d = feeDrafts[row.id]; if (!d) return; const percentageFee = Number(d.percentageFee.replace(',', '.')) || 0; const fixedFee = Number(d.fixedFee.replace(',', '.')) || 0; if (percentageFee < 0 || fixedFee < 0) { error('Taxas não podem ser negativas.'); return; } try { await api.put('/settings/card-fees', { id: row.id, method: row.method, cardType: row.cardType, installments: row.installments, percentageFee, fixedFee, active: d.active }); success('Taxa salva!'); qc.invalidateQueries({ queryKey: ['card-fees'] }); } catch (e) { error(e instanceof Error ? e.message : 'Erro ao salvar taxa'); } };

  if (isLoading) return <LoadingState />; if (isError) return <ErrorState onRetry={() => refetch()} />;

  return <form onSubmit={onSubmit} className="space-y-4">
    {validationError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
    <CouponManager />
    <Card title="Formas de pagamento aceitas no cardápio" action={<Badge tone="info">{methods.length} ativa(s)</Badge>}>
      <div className="space-y-2.5">{PAYMENT_OPTIONS.map((opt) => { const Icon = opt.icon; return <label key={opt.value} className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm"><span className="flex items-center gap-2"><Icon className="h-4 w-4 text-brand-600" />{opt.label}</span><input type="checkbox" checked={methods.includes(opt.value)} onChange={() => toggle(opt.value)} disabled={!canManage} className="h-4 w-4 accent-brand-600" /></label>; })}</div>
      <p className="mt-3 text-xs text-ink-muted">Formas já suportadas no registro de pedidos (PIX, Dinheiro, Crédito, Débito). Pagamentos existentes não são afetados.</p>
    </Card>
    <Card title="Recebimento via Pix no cardápio">
      <div className="space-y-3">
        <p className="text-xs text-ink-muted">Esses dados serão usados para gerar um QR Code com o valor exato de cada pedido. O pagamento continuará pendente até a loja confirmar o recebimento.</p>
        <Input label="Chave Pix" value={pixKey} onChange={(e) => setPixKey(e.target.value)} disabled={!canManage} placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória" maxLength={77} hint="Se for CPF ou CNPJ, pode informar com pontuação: o sistema remove a formatação ao salvar." />
        <Input label="Nome do titular no QR Code" value={pixMerchantName} onChange={(e) => setPixMerchantName(e.target.value)} disabled={!canManage} placeholder="Ex.: ANA CAROLINA" maxLength={25} hint={`${pixMerchantName.length}/25 caracteres. O padrão Pix permite no máximo 25; use o nome abreviado que o banco reconhece.`} />
        <Input label="Cidade no QR Code" value={pixMerchantCity} onChange={(e) => setPixMerchantCity(e.target.value)} disabled={!canManage} placeholder="Ex.: SAO LOURENCO" maxLength={15} hint={`${pixMerchantCity.length}/15 caracteres. O padrão Pix permite no máximo 15; use uma abreviação da cidade se necessário.`} />
        <p className="text-xs text-ink-muted">A chave Pix só será enviada à tela de acompanhamento de pedidos pagos via Pix. Confira se o nome e a cidade correspondem aos dados reconhecidos pelo banco recebedor.</p>
      </div>
    </Card>
    <Card title="Taxas de cartão">
      {canManage && <div className="mb-4 space-y-3 rounded-md border border-line p-3">
        <p className="text-sm font-semibold">Cadastrar nova taxa</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Select label="Forma de pagamento" value={newFeeMethod} onChange={(e) => { setNewFeeMethod(e.target.value as 'DEBIT_CARD' | 'CREDIT_CARD'); setNewFeeInstallments('1'); }} options={[{ value: 'DEBIT_CARD', label: 'Cartão de débito' }, { value: 'CREDIT_CARD', label: 'Cartão de crédito' }]} />
          {newFeeMethod === 'CREDIT_CARD' ? <Select label="Parcelas" value={newFeeInstallments} onChange={(e) => setNewFeeInstallments(e.target.value)} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} /> : <div><label className="mb-1 block text-sm font-medium">Parcelas</label><p className="rounded-md border border-line bg-surface-muted px-3 py-2 text-sm">1x (débito)</p></div>}
          <Input label="Taxa percentual (%)" type="number" min="0" step="0.01" value={newFeePercentage} onChange={(e) => setNewFeePercentage(e.target.value)} placeholder="Ex.: 1,99" />
          <Input label="Taxa fixa (R$)" type="number" min="0" step="0.01" value={newFeeFixed} onChange={(e) => setNewFeeFixed(e.target.value)} />
        </div>
        <div className="flex justify-end"><Button type="button" size="sm" loading={createFee.isPending} disabled={!newFeePercentage.trim()} onClick={() => createFee.mutate()}>Cadastrar taxa</Button></div>
        <p className="text-xs text-ink-muted">Informe 1,99 para representar 1,99%. Para débito, o sistema cadastra automaticamente em 1x.</p>
      </div>}
      {feeRows.length === 0 ? <p className="text-xs text-ink-muted">Nenhuma regra cadastrada ainda. Use o formulário acima para adicionar as taxas da sua maquininha.</p> : <div className="space-y-3">{feeRows.map((row) => { const d = feeDrafts[row.id] ?? { percentageFee: '0', fixedFee: '0', active: true }; return <div key={row.id} className="grid grid-cols-2 items-end gap-2 rounded-md border border-line p-3 sm:grid-cols-[1fr_90px_90px_auto_auto]"><div className="col-span-2 sm:col-span-1"><p className="text-sm font-medium">{row.method} · {row.cardType} · {row.installments}x</p></div><Input label="% taxa" value={d.percentageFee} disabled={!canManage} onChange={(e) => setFeeDrafts((x) => ({ ...x, [row.id]: { ...d, percentageFee: e.target.value } }))} /><Input label="Taxa fixa" value={d.fixedFee} disabled={!canManage} onChange={(e) => setFeeDrafts((x) => ({ ...x, [row.id]: { ...d, fixedFee: e.target.value } }))} /><label className="flex h-10 items-center gap-1 text-xs"><input type="checkbox" checked={d.active} disabled={!canManage} onChange={(e) => setFeeDrafts((x) => ({ ...x, [row.id]: { ...d, active: e.target.checked } }))} />Ativa</label>{canManage && <Button type="button" variant="outline" size="sm" onClick={() => saveFeeRow(row)}>Salvar</Button>}</div>; })}</div>}
    </Card>
    {canManage && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Salvar pagamento</Button></div>}
  </form>;
}
