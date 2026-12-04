'use client';
import { useQuery } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface Product { id: string; name: string; salePrice: string; }
export function ProductSelector({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useQuery({ queryKey: ['products-select'], queryFn: () => api.get<{ data: Product[] } | Product[]>('/products?pageSize=100').then((r) => (Array.isArray(r) ? r : r.data)) });
  const products = data ?? [];
  return <Select label="Produto" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Selecione..." options={products.map((p) => ({ value: p.id, label: `${p.name} — ${formatCurrency(p.salePrice)}` }))} />;
}
