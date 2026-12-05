'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

interface Customer { id: string; name: string; phone?: string; }

/** Customer is REQUIRED. Search existing by name OR create a new customer inline. */
export function CustomerSelector({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['customer-search', query],
    enabled: open,
    queryFn: () => api.get<{ data: Customer[] } | Customer[]>(`/customers?pageSize=20&search=${encodeURIComponent(query)}`).then((r) => (Array.isArray(r) ? r : r.data)),
  });
  const customers = data ?? [];

  const selectedName = () => customers.find((c) => c.id === value)?.name;

  const createCustomer = async () => {
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const c = await api.post<Customer>('/customers', { name: newName.trim(), phone: newPhone.trim() || undefined });
      await qc.invalidateQueries({ queryKey: ['customer-search'] });
      onChange(c.id); setCreating(false); setOpen(false); setNewName(''); setNewPhone('');
    } finally { setBusy(false); }
  };

  return (
    <div className="relative w-full">
      <label className="mb-1 block text-sm font-medium">Cliente <span className="text-danger">*</span></label>
      <input
        value={open ? query : (selectedName() ?? query)}
        onFocus={() => { setOpen(true); setQuery(''); }}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        placeholder="Buscar cliente por nome..."
        className={'h-10 w-full rounded-md border bg-white px-3 text-sm focus-ring ' + (value ? 'border-line' : 'border-danger')}
      />
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute z-20 mt-1 w-full rounded-md border border-line bg-white shadow-pop">
            <ul className="max-h-52 overflow-y-auto">
              {isLoading && <li className="px-3 py-2 text-sm text-ink-muted">Buscando...</li>}
              {!isLoading && customers.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">Nenhum cliente encontrado</li>}
              {customers.map((c) => <li key={c.id}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-surface-muted" onClick={() => { onChange(c.id); setOpen(false); setQuery(''); }}>{c.name}{c.phone ? <span className="text-ink-subtle"> · {c.phone}</span> : null}</button></li>)}
            </ul>
            {!creating ? (
              <button type="button" className="w-full border-t border-line px-3 py-2 text-left text-sm text-brand-600 hover:bg-surface-muted" onClick={() => setCreating(true)}>+ Criar novo cliente</button>
            ) : (
              <div className="space-y-2 border-t border-line p-3">
                <Input label="Nome" value={newName} onChange={(e) => setNewName(e.target.value)} />
                <Input label="Telefone" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
                <div className="flex gap-2"><Button type="button" size="sm" loading={busy} onClick={createCustomer}>Criar</Button><Button type="button" size="sm" variant="outline" onClick={() => setCreating(false)}>Cancelar</Button></div>
              </div>
            )}
          </div>
        </>
      )}
      {!value && !open && <p className="mt-1 text-xs text-danger">Selecione ou crie um cliente.</p>}
    </div>
  );
}
