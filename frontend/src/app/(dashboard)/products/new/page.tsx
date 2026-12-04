'use client';
import { useRouter } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { ProductForm, type ProductFormValues } from '@/features/products/ProductForm';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';

export default function NewProductPage() {
  const router = useRouter(); const { success, error } = useToast();
  const onSubmit = async (v: ProductFormValues) => { try { await api.post('/products', v); success('Produto criado!'); router.push('/products'); } catch (e) { error(e instanceof Error ? e.message : 'Erro ao salvar'); } };
  return <PageContainer><PageHeader title="Novo produto" breadcrumbs={[{ label: 'Produtos', href: '/products' }, { label: 'Novo' }]} /><ProductForm onSubmit={onSubmit} /></PageContainer>;
}
