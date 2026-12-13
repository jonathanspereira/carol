'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Switch';
import { LoadingState, ErrorState } from '@/components/ui/States';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/features/auth/AuthProvider';

interface SettingsPayload {
  businessName?: string | null; publicDescription?: string | null; contactPhone?: string | null; whatsappNumber?: string | null;
  address?: string | null; publicAddress?: string | null; email?: string | null; cnpj?: string | null; logoUrl?: string | null; bannerUrl?: string | null;
  publicMenuEnabled?: boolean; publicMenuSlug?: string | null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function StoreData() {
  const qc = useQueryClient(); const { success, error } = useToast(); const { hasPermission } = useAuth(); const canManage = hasPermission('settings.manage');
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['settings'], queryFn: () => api.get<SettingsPayload>('/settings') });
  const [form, setForm] = useState<SettingsPayload>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const uploadImage = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) throw new Error('A imagem deve ter no máximo 5 MB.');
    const body = new FormData(); body.append('file', file);
    return api.post<{ imageUrl: string }>('/settings/upload-image', body);
  };
  useEffect(() => { if (data) setForm({ ...data }); }, [data]);
  const set = <K extends keyof SettingsPayload>(k: K, v: SettingsPayload[K]) => setForm((f) => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.patch('/settings', payload),
    onSuccess: () => { success('Dados da loja salvos!'); setValidationError(null); qc.invalidateQueries({ queryKey: ['settings'] }); },
    onError: (e) => error(e instanceof Error ? e.message : 'Erro ao salvar dados da loja'),
  });

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setValidationError(null);
    if (form.email && !EMAIL_RE.test(form.email.trim())) { setValidationError('E-mail inválido.'); return; }
    if (form.publicMenuSlug && form.publicMenuSlug.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.publicMenuSlug.trim())) { setValidationError('Slug público inválido (letras minúsculas, números e hífens).'); return; }
    (async () => {
      try {
        setUploadingImage(true);
        const logo = logoFile ? (await uploadImage(logoFile)).imageUrl : form.logoUrl ?? null;
        const banner = bannerFile ? (await uploadImage(bannerFile)).imageUrl : form.bannerUrl ?? null;
        save.mutate({
      businessName: form.businessName?.trim() || undefined,
      publicDescription: form.publicDescription?.trim() || null,
      contactPhone: form.contactPhone?.trim() || null,
      whatsappNumber: form.whatsappNumber?.trim() || null,
      address: form.address?.trim() || undefined,
      publicAddress: form.publicAddress?.trim() || null,
      email: form.email?.trim() || undefined,
      cnpj: form.cnpj?.trim() || undefined,
      logoUrl: logo,
      bannerUrl: banner,
      publicMenuEnabled: !!form.publicMenuEnabled,
      publicMenuSlug: form.publicMenuSlug?.trim() || null,
        });
        setLogoFile(null); setBannerFile(null);
      } catch (e) { error(e instanceof Error ? e.message : 'Erro ao enviar imagem'); }
      finally { setUploadingImage(false); }
    })();
  };

  if (isLoading) return <LoadingState />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;

  return <form onSubmit={onSubmit} className="space-y-4">
    {validationError && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger" role="alert">{validationError}</p>}
    <Card title="Dados da Loja">
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nome da loja" value={form.businessName ?? ''} onChange={(e) => set('businessName', e.target.value)} disabled={!canManage} />
        <Input label="CNPJ" value={form.cnpj ?? ''} onChange={(e) => set('cnpj', e.target.value)} disabled={!canManage} />
        <Input label="Telefone" type="tel" value={form.contactPhone ?? ''} onChange={(e) => set('contactPhone', e.target.value)} disabled={!canManage} />
        <Input label="WhatsApp" type="tel" value={form.whatsappNumber ?? ''} onChange={(e) => set('whatsappNumber', e.target.value)} disabled={!canManage} placeholder="5581999999999" />
        <Input label="E-mail" type="email" value={form.email ?? ''} onChange={(e) => set('email', e.target.value)} disabled={!canManage} />
        <Input label="Endereço" value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} disabled={!canManage} />
        <div className="sm:col-span-2"><Textarea label="Descrição da loja" value={form.publicDescription ?? ''} onChange={(e) => set('publicDescription', e.target.value)} disabled={!canManage} /></div>
      </div>
    </Card>
    <Card title="Informações públicas">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-4">
          <Switch label="Cardápio público ativo" checked={!!form.publicMenuEnabled} onCheckedChange={(v) => set('publicMenuEnabled', v)} disabled={!canManage} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Slug público" value={form.publicMenuSlug ?? ''} onChange={(e) => set('publicMenuSlug', e.target.value)} disabled={!canManage} placeholder="minha-loja" />
          <Input label="Endereço público" value={form.publicAddress ?? ''} onChange={(e) => set('publicAddress', e.target.value)} disabled={!canManage} />
          <div className="space-y-2"><label className="block text-sm font-medium">Foto de perfil do cardápio</label>{form.logoUrl && <img src={form.logoUrl} alt="Foto de perfil" className="h-20 w-20 rounded-full border object-cover" />}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!canManage} onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} />{logoFile && <p className="text-xs text-ink-muted">{logoFile.name}</p>}</div>
          <div className="space-y-2"><label className="block text-sm font-medium">Imagem de capa do cardápio</label>{form.bannerUrl && <img src={form.bannerUrl} alt="Capa do cardápio" className="h-24 w-full rounded-md border object-cover" />}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!canManage} onChange={(e) => setBannerFile(e.target.files?.[0] ?? null)} />{bannerFile && <p className="text-xs text-ink-muted">{bannerFile.name}</p>}</div>
        </div>
      </div>
    </Card>
    {canManage && <div className="flex justify-end"><Button type="submit" loading={save.isPending || uploadingImage}>Salvar dados</Button></div>}
  </form>;
}
