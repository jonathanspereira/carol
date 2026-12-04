'use client';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Switch } from '@/components/ui/Switch';
import { Card } from '@/components/ui/Card';

export const productSchema = z.object({
  name: z.string().min(1, 'Informe o nome'), description: z.string().optional(), sku: z.string().optional(), barcode: z.string().optional(),
  salePrice: z.coerce.number().min(0, 'Preço inválido'), costPrice: z.coerce.number().min(0).optional(), imageUrl: z.string().optional(),
  active: z.boolean().default(true), available: z.boolean().default(true), trackStock: z.boolean().default(false), supportsHalfAndHalf: z.boolean().default(false)
});
export type ProductFormValues = z.infer<typeof productSchema>;

export function ProductForm({ defaultValues, onSubmit, submitting }: { defaultValues?: Partial<ProductFormValues>; onSubmit: (v: ProductFormValues) => void; submitting?: boolean }) {
  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<ProductFormValues>({ resolver: zodResolver(productSchema), defaultValues: { active: true, available: true, trackStock: false, supportsHalfAndHalf: false, ...defaultValues } });
  useEffect(() => { if (defaultValues) reset({ active: true, available: true, trackStock: false, supportsHalfAndHalf: false, ...defaultValues }); }, [defaultValues, reset]);
  const v = watch();
  return <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
    <Card title="Dados do produto"><div className="grid gap-3 sm:grid-cols-2">
      <Input label="Nome" {...register('name')} error={errors.name?.message} />
      <Input label="Preço de venda (R$)" type="number" step="0.01" {...register('salePrice')} error={errors.salePrice?.message} />
      <Input label="Custo (R$)" type="number" step="0.01" {...register('costPrice')} error={errors.costPrice?.message} />
      <Input label="SKU" {...register('sku')} />
      <Input label="Código de barras" {...register('barcode')} />
      <Input label="URL da imagem" {...register('imageUrl')} />
      <div className="sm:col-span-2"><Textarea label="Descrição" {...register('description')} /></div>
    </div></Card>
    <Card title="Configurações"><div className="space-y-3">
      <Switch label="Produto ativo" checked={!!v.active} onCheckedChange={(c) => setValue('active', c)} />
      <Switch label="Disponível para venda" checked={!!v.available} onCheckedChange={(c) => setValue('available', c)} />
      <Switch label="Controlar estoque" checked={!!v.trackStock} onCheckedChange={(c) => setValue('trackStock', c)} />
      <Switch label="Permitir meio a meio" checked={!!v.supportsHalfAndHalf} onCheckedChange={(c) => setValue('supportsHalfAndHalf', c)} />
    </div></Card>
    <Button type="submit" loading={submitting}>Salvar produto</Button>
  </form>;
}
