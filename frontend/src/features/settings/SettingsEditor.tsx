'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Copy, Check, Globe, Store, CreditCard, Settings2 } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Tabs } from '@/components/ui/Tabs';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Select';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';
import { api } from '@/lib/api';

interface BusinessHourRow {
  day: number;
  open: string;
  close: string;
  enabled: boolean;
}

interface SettingsPayload {
  businessName?: string | null;
  cnpj?: string | null;
  email?: string | null;
  address?: string | null;
  logoUrl?: string | null;
  currency?: string;
  timezone?: string;
  locale?: string;
  orderNumberPrefix?: string;
  deductInventoryOnStatus?: string;
  allowNegativeStock?: boolean;
  taxRatePercent?: string | number;
  defaultProfitMarginPercent?: string | number;
  indirectCostPercent?: string | number;
  businessHoursJson?: BusinessHourRow[] | null;
  paymentMethodsJson?: string[] | null;
  publicMenuEnabled?: boolean;
  publicMenuSlug?: string | null;
  bannerUrl?: string | null;
  publicDescription?: string | null;
  contactPhone?: string | null;
  whatsappNumber?: string | null;
  publicAddress?: string | null;
  deliveryEnabled?: boolean;
  pickupEnabled?: boolean;
  minimumOrderAmount?: string | number;
  defaultDeliveryFee?: string | number;
  freeDeliveryThreshold?: string | number | null;
  estimatedPrepMinutes?: number;
  acceptingPublicOrders?: boolean;
}

const DAY_NAMES = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const PAYMENT_OPTIONS = [
  { value: 'PIX', label: 'PIX' },
  { value: 'CASH', label: 'Dinheiro' },
  { value: 'DEBIT_CARD', label: 'Cartão de Débito' },
  { value: 'CREDIT_CARD', label: 'Cartão de Crédito' },
];

const DEFAULT_HOURS: BusinessHourRow[] = DAY_NAMES.map((_, day) => ({
  day,
  open: '08:00',
  close: '22:00',
  enabled: true,
}));

export function SettingsEditor({ initialTab }: { initialTab?: string } = {}) {
  const qc = useQueryClient();
  const { success, error } = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [tab, setTab] = useState(initialTab ?? 'cardapio');
  const [copied, setCopied] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get<SettingsPayload>('/settings'),
  });

  // Form state
  const [publicMenuEnabled, setPublicMenuEnabled] = useState(false);
  const [acceptingPublicOrders, setAcceptingPublicOrders] = useState(true);
  const [publicMenuSlug, setPublicMenuSlug] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [publicDescription, setPublicDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [uploadingBrandImages, setUploadingBrandImages] = useState(false);
  const [contactPhone, setContactPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [publicAddress, setPublicAddress] = useState('');
  const [deliveryEnabled, setDeliveryEnabled] = useState(true);
  const [pickupEnabled, setPickupEnabled] = useState(true);
  const [minimumOrderAmount, setMinimumOrderAmount] = useState('0');
  const [defaultDeliveryFee, setDefaultDeliveryFee] = useState('0');
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('');
  const [estimatedPrepMinutes, setEstimatedPrepMinutes] = useState('30');
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['PIX', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD']);
  const [hours, setHours] = useState<BusinessHourRow[]>(DEFAULT_HOURS);

  // Company / Costing fields
  const [cnpj, setCnpj] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [orderNumberPrefix, setOrderNumberPrefix] = useState('PED');
  const [deductInventoryOnStatus, setDeductInventoryOnStatus] = useState('CONFIRMED');
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);

  const [slugCheck, setSlugCheck] = useState<{ slug: string; available: boolean; reason?: string | null } | null>(null);

  useEffect(() => {
    if (!data) return;
    setPublicMenuEnabled(!!data.publicMenuEnabled);
    setAcceptingPublicOrders(data.acceptingPublicOrders !== false);
    setPublicMenuSlug(data.publicMenuSlug ?? '');
    setBusinessName(data.businessName ?? '');
    setPublicDescription(data.publicDescription ?? '');
    setLogoUrl(data.logoUrl ?? '');
    setBannerUrl(data.bannerUrl ?? '');
    setContactPhone(data.contactPhone ?? '');
    setWhatsappNumber(data.whatsappNumber ?? '');
    setPublicAddress(data.publicAddress ?? data.address ?? '');
    setDeliveryEnabled(data.deliveryEnabled !== false);
    setPickupEnabled(data.pickupEnabled !== false);
    setMinimumOrderAmount(String(data.minimumOrderAmount ?? '0'));
    setDefaultDeliveryFee(String(data.defaultDeliveryFee ?? '0'));
    setFreeDeliveryThreshold(data.freeDeliveryThreshold != null ? String(data.freeDeliveryThreshold) : '');
    setEstimatedPrepMinutes(String(data.estimatedPrepMinutes ?? 30));

    const methods = Array.isArray(data.paymentMethodsJson) && data.paymentMethodsJson.length
      ? data.paymentMethodsJson
      : ['PIX', 'CASH', 'DEBIT_CARD', 'CREDIT_CARD'];
    setPaymentMethods(methods);

    if (Array.isArray(data.businessHoursJson) && data.businessHoursJson.length > 0) {
      const byDay = new Map(data.businessHoursJson.map((h) => [Number(h.day), h]));
      setHours(
        DAY_NAMES.map((_, day) => {
          const found = byDay.get(day);
          return found
            ? { day, open: found.open || '08:00', close: found.close || '22:00', enabled: found.enabled !== false }
            : { day, open: '08:00', close: '22:00', enabled: false };
        }),
      );
    } else {
      setHours(DEFAULT_HOURS);
    }

    setCnpj(data.cnpj ?? '');
    setEmail(data.email ?? '');
    setAddress(data.address ?? '');
    setOrderNumberPrefix(data.orderNumberPrefix ?? 'PED');
    setDeductInventoryOnStatus(data.deductInventoryOnStatus ?? 'CONFIRMED');
    setAllowNegativeStock(!!data.allowNegativeStock);
  }, [data]);

  // Debounced slug check: distinguish available / unavailable / error; ignore stale responses
  const [slugError, setSlugError] = useState(false);
  useEffect(() => {
    const trimmed = publicMenuSlug.trim();
    if (!trimmed) { setSlugCheck(null); setSlugError(false); return; }
    let cancelled = false;
    setSlugError(false);
    const timer = setTimeout(() => {
      api
        .get<{ slug: string; available: boolean; reason?: string | null }>(
          `/settings/slug-availability?slug=${encodeURIComponent(trimmed)}`,
        )
        .then((r) => { if (!cancelled) { setSlugCheck(r); setSlugError(false); } })
        .catch(() => { if (!cancelled) { setSlugCheck(null); setSlugError(true); } });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [publicMenuSlug]);

  const saveMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch('/settings', payload),
    onSuccess: () => {
      success('Configurações salvas com sucesso!');
      qc.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar configurações'),
  });

  const publicUrl = useMemo(() => {
    const slug = (slugCheck?.slug || publicMenuSlug || '').trim();
    if (!slug) return '';
    if (typeof window !== 'undefined') return `${window.location.origin}/cardapio/${slug}`;
    return `/cardapio/${slug}`;
  }, [slugCheck, publicMenuSlug]);

  const handleSavePublicMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentMethods.length) {
      error('Selecione ao menos uma forma de pagamento aceita no cardápio.');
      return;
    }
    try {
      setUploadingBrandImages(true);
      const upload = async (file: File) => {
        if (file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 5 MB.');
        const body = new FormData(); body.append('file', file);
        return (await api.post<{ imageUrl: string }>('/settings/upload-image', body)).imageUrl;
      };
      const savedLogoUrl = logoFile ? await upload(logoFile) : logoUrl.trim() || null;
      const savedBannerUrl = bannerFile ? await upload(bannerFile) : bannerUrl.trim() || null;
      saveMutation.mutate({
      publicMenuEnabled,
      acceptingPublicOrders,
      publicMenuSlug: publicMenuSlug.trim() || null,
      businessName: businessName.trim() || undefined,
      publicDescription: publicDescription.trim() || null,
      logoUrl: savedLogoUrl,
      bannerUrl: savedBannerUrl,
      contactPhone: contactPhone.trim() || null,
      whatsappNumber: whatsappNumber.trim() || null,
      publicAddress: publicAddress.trim() || null,
      deliveryEnabled,
      pickupEnabled,
      minimumOrderAmount: Number(minimumOrderAmount) || 0,
      defaultDeliveryFee: Number(defaultDeliveryFee) || 0,
      freeDeliveryThreshold: freeDeliveryThreshold.trim() ? Number(freeDeliveryThreshold) : null,
      estimatedPrepMinutes: Math.max(1, Number(estimatedPrepMinutes) || 30),
      paymentMethodsJson: paymentMethods,
      businessHoursJson: hours,
      });
      setLogoFile(null); setBannerFile(null);
    } catch (e) {
      error(e instanceof Error ? e.message : 'Erro ao enviar imagem');
    } finally {
      setUploadingBrandImages(false);
    }
  };

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate({
      businessName: businessName.trim() || undefined,
      cnpj: cnpj.trim() || undefined,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      logoUrl: logoUrl.trim() || undefined,
      orderNumberPrefix: orderNumberPrefix.trim() || 'PED',
      deductInventoryOnStatus,
      allowNegativeStock,
    });
  };

  const toggleMethod = (m: string) => {
    setPaymentMethods((prev) =>
      prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m],
    );
  };

  const copyLink = async () => {
    if (!publicUrl || typeof navigator === 'undefined') return;
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Configurações"
        description="Dados da empresa, cardápio online público, horários, entrega e estoque"
        action={
          data?.publicMenuEnabled && data?.publicMenuSlug ? (
            <a href={`/cardapio/${data.publicMenuSlug}`} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline" icon={<ExternalLink className="h-4 w-4" />}>
                Visualizar cardápio
              </Button>
            </a>
          ) : undefined
        }
      />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="space-y-4">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              ...(initialTab === 'cardapio' ? [{ value: 'cardapio', label: 'Cardápio Online' }] : []),
              { value: 'horarios', label: 'Horários de Funcionamento' },
              { value: 'empresa', label: 'Empresa e Estoque' },
            ]}
          />

          {tab === 'cardapio' && (
            <form onSubmit={handleSavePublicMenu} className="space-y-4">
              <Card
                title="Publicação e link público"
                action={
                  <Badge tone={publicMenuEnabled ? 'success' : 'neutral'}>
                    {publicMenuEnabled ? 'Publicado' : 'Desativado'}
                  </Badge>
                }
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-6">
                    <Switch
                      label="Ativar cardápio online público"
                      checked={publicMenuEnabled}
                      onCheckedChange={setPublicMenuEnabled}
                      disabled={!canManage}
                    />
                    <Switch
                      label="Aceitando pedidos online"
                      checked={acceptingPublicOrders}
                      onCheckedChange={setAcceptingPublicOrders}
                      disabled={!canManage}
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Input
                        label="Slug da URL pública"
                        value={publicMenuSlug}
                        onChange={(e) => setPublicMenuSlug(e.target.value)}
                        placeholder="ex: padaria-aurora"
                        disabled={!canManage}
                      />
                      {slugError && <p className="mt-1 text-xs text-danger" role="alert">Não foi possível verificar a disponibilidade do slug. Tente novamente.</p>}
                      {!slugError && slugCheck && (
                        <p className={`mt-1 text-xs ${slugCheck.available ? 'text-success' : 'text-danger'}`}>
                          {slugCheck.available
                            ? `Disponível: /cardapio/${slugCheck.slug}`
                            : slugCheck.reason ?? 'Slug indisponível'}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col justify-end gap-2">
                      {publicUrl && (
                        <div className="flex items-center gap-2 rounded-md border border-line bg-surface-muted px-3 py-2 text-xs">
                          <Globe className="h-4 w-4 shrink-0 text-brand-600" />
                          <span className="truncate flex-1 text-ink">{publicUrl}</span>
                          <button
                            type="button"
                            onClick={copyLink}
                            className="text-brand-700 hover:underline inline-flex items-center gap-1"
                          >
                            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copied ? 'Copiado' : 'Copiar'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </Card>

              <Card title="Identidade visual e contato público">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Nome de exibição da loja"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    disabled={!canManage}
                  />
                  <Input
                    label="Endereço público"
                    value={publicAddress}
                    onChange={(e) => setPublicAddress(e.target.value)}
                    placeholder="Rua, número, bairro, cidade"
                    disabled={!canManage}
                  />
                  <Input
                    label="Telefone de contato"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="(81) 99999-9999"
                    disabled={!canManage}
                  />
                  <Input
                    label="WhatsApp (com DDD e código do país)"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="5581999999999"
                    disabled={!canManage}
                  />
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">Foto de perfil do cardápio</label>
                    {logoUrl && <img src={logoUrl} alt="Foto de perfil" className="h-20 w-20 rounded-full border object-cover" />}
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!canManage} onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} />
                    {logoFile && <p className="text-xs text-ink-muted">{logoFile.name}</p>}
                  </div>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">Imagem de capa do cardápio</label>
                    {bannerUrl && <img src={bannerUrl} alt="Capa do cardápio" className="h-24 w-full rounded-md border object-cover" />}
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={!canManage} onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)} />
                    {bannerFile && <p className="text-xs text-ink-muted">{bannerFile.name}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <Textarea
                      label="Descrição curta da loja"
                      value={publicDescription}
                      onChange={(e) => setPublicDescription(e.target.value)}
                      placeholder="Conte aos clientes o que vocês preparam..."
                      disabled={!canManage}
                    />
                  </div>
                </div>
              </Card>

              <div className="grid gap-4 md:grid-cols-2">
                <Card title="Entrega e retirada">
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-6">
                      <Switch
                        label="Entrega habilitada"
                        checked={deliveryEnabled}
                        onCheckedChange={setDeliveryEnabled}
                        disabled={!canManage}
                      />
                      <Switch
                        label="Retirada habilitada"
                        checked={pickupEnabled}
                        onCheckedChange={setPickupEnabled}
                        disabled={!canManage}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        label="Taxa de entrega (R$)"
                        type="number"
                        step="0.01"
                        min={0}
                        value={defaultDeliveryFee}
                        onChange={(e) => setDefaultDeliveryFee(e.target.value)}
                        disabled={!canManage}
                      />
                      <Input
                        label="Frete grátis acima de (R$)"
                        type="number"
                        step="0.01"
                        min={0}
                        value={freeDeliveryThreshold}
                        onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                        placeholder="Opcional"
                        disabled={!canManage}
                      />
                      <Input
                        label="Pedido mínimo (R$)"
                        type="number"
                        step="0.01"
                        min={0}
                        value={minimumOrderAmount}
                        onChange={(e) => setMinimumOrderAmount(e.target.value)}
                        disabled={!canManage}
                      />
                      <Input
                        label="Preparo estimado (min)"
                        type="number"
                        min={1}
                        max={480}
                        value={estimatedPrepMinutes}
                        onChange={(e) => setEstimatedPrepMinutes(e.target.value)}
                        disabled={!canManage}
                      />
                    </div>
                  </div>
                </Card>

                <Card title="Formas de pagamento aceitas no cardápio">
                  <div className="space-y-2.5">
                    {PAYMENT_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className="flex items-center justify-between rounded-md border border-line px-3 py-2 text-sm"
                      >
                        <span className="flex items-center gap-2">
                          <CreditCard className="h-4 w-4 text-brand-600" />
                          {opt.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={paymentMethods.includes(opt.value)}
                          onChange={() => toggleMethod(opt.value)}
                          disabled={!canManage}
                          className="h-4 w-4 accent-brand-600"
                        />
                      </label>
                    ))}
                  </div>
                </Card>
              </div>

              {canManage && (
                <div className="flex justify-end">
                  <Button type="submit" loading={saveMutation.isPending || uploadingBrandImages}>
                    Salvar configurações do cardápio
                  </Button>
                </div>
              )}
            </form>
          )}

          {tab === 'horarios' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate({ businessHoursJson: hours });
              }}
              className="space-y-4"
            >
              <Card title="Horários de funcionamento (America/Recife)">
                <div className="space-y-2">
                  {hours.map((row, idx) => (
                    <div
                      key={row.day}
                      className="grid grid-cols-1 items-center gap-3 rounded-lg border border-line bg-surface-subtle p-3 sm:grid-cols-[180px_auto_1fr_1fr]"
                    >
                      <span className="text-sm font-medium text-ink">{DAY_NAMES[row.day]}</span>
                      <Switch
                        label={row.enabled ? 'Aberto' : 'Fechado'}
                        checked={row.enabled}
                        onCheckedChange={(v) =>
                          setHours((arr) => arr.map((x, i) => (i === idx ? { ...x, enabled: v } : x)))
                        }
                        disabled={!canManage}
                      />
                      <Input
                        label="Abertura"
                        type="time"
                        value={row.open}
                        disabled={!row.enabled || !canManage}
                        onChange={(e) =>
                          setHours((arr) => arr.map((x, i) => (i === idx ? { ...x, open: e.target.value } : x)))
                        }
                      />
                      <Input
                        label="Fechamento"
                        type="time"
                        value={row.close}
                        disabled={!row.enabled || !canManage}
                        onChange={(e) =>
                          setHours((arr) => arr.map((x, i) => (i === idx ? { ...x, close: e.target.value } : x)))
                        }
                      />
                    </div>
                  ))}
                </div>
              </Card>

              {canManage && (
                <div className="flex justify-end">
                  <Button type="submit" loading={saveMutation.isPending}>
                    Salvar horários
                  </Button>
                </div>
              )}
            </form>
          )}

          {tab === 'empresa' && (
            <form onSubmit={handleSaveCompany} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card title="Dados cadastrais">
                  <div className="space-y-3">
                    <Input label="Razão social / Nome" value={businessName} onChange={(e) => setBusinessName(e.target.value)} disabled={!canManage} />
                    <Input label="CNPJ" value={cnpj} onChange={(e) => setCnpj(e.target.value)} disabled={!canManage} />
                    <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} disabled={!canManage} />
                    <Input label="Endereço" value={address} onChange={(e) => setAddress(e.target.value)} disabled={!canManage} />
                  </div>
                </Card>

                <Card title="Políticas operacionais e estoque">
                  <div className="space-y-3">
                    <Input
                      label="Prefixo de pedidos"
                      value={orderNumberPrefix}
                      onChange={(e) => setOrderNumberPrefix(e.target.value)}
                      disabled={!canManage}
                    />
                    <Select
                      label="Baixar estoque ao atingir status"
                      value={deductInventoryOnStatus}
                      onChange={(e) => setDeductInventoryOnStatus(e.target.value)}
                      disabled={!canManage}
                      options={[
                        { value: 'PENDING', label: 'Recebido (PENDING)' },
                        { value: 'CONFIRMED', label: 'Confirmado (CONFIRMED)' },
                        { value: 'IN_PREPARATION', label: 'Em preparo (IN_PREPARATION)' },
                        { value: 'READY', label: 'Pronto (READY)' },
                      ]}
                    />
                    <Switch
                      label="Permitir estoque negativo"
                      checked={allowNegativeStock}
                      onCheckedChange={setAllowNegativeStock}
                      disabled={!canManage}
                    />
                    <div className="rounded-md bg-surface-muted p-3 text-xs text-ink-muted flex items-center gap-2">
                      <Store className="h-4 w-4 text-brand-600 shrink-0" />
                      <span>Moeda: BRL · Fuso: {data?.timezone ?? 'America/Recife'} · Idioma: {data?.locale ?? 'pt-BR'}</span>
                    </div>
                  </div>
                </Card>
              </div>

              {canManage && (
                <div className="flex justify-end">
                  <Button type="submit" loading={saveMutation.isPending} icon={<Settings2 className="h-4 w-4" />}>
                    Salvar dados da empresa
                  </Button>
                </div>
              )}
            </form>
          )}
        </div>
      )}
    </PageContainer>
  );
}
