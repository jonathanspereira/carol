'use client';
import { useQuery } from '@tanstack/react-query';
import { Select } from '@/components/ui/Select';
import { api } from '@/lib/api';

interface Customer { id: string; name: string; }
export function CustomerSelector({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useQuery({ queryKey: ['customers-select'], queryFn: () => api.get<{ data: Customer[] } | Customer[]>('/customers?pageSize=100').then((r) => (Array.isArray(r) ? r : r.data)) });
  return <Select label="Cliente" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Sem cliente / balcão" options={[{ value: '', label: 'Sem cliente' }, ...((data ?? []).map((c) => ({ value: c.id, label: c.name })))]} />;
}
