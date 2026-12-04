'use client';
import { Search } from 'lucide-react';
export function SearchInput({ value, onChange, placeholder = 'Buscar...', className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return <div className={'relative ' + (className ?? '')}><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 w-full rounded-md border border-line bg-white pl-9 pr-3 text-sm focus-ring" /></div>;
}
