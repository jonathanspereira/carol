'use client';
import { useState } from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

interface Breakdown { ingredientCost: string; packagingCost: string; laborCost: string; indirectCost: string; totalCost: string; suggestedSalePrice: string; }
export default function PricingCalculatorPage() {
  const [form, setForm] = useState({ quantity: '100', unitCost: '0.01', yieldQuantity: '1', laborCost: '0', packagingCost: '0', indirectCostPercent: '0', profitMarginPercent: '50' });
  const [result, setResult] = useState<Breakdown | null>(null);
  const calc = async () => { const r = await api.post<Breakdown>('/pricing/product-cost', { yieldQuantity: Number(form.yieldQuantity), items: [{ quantity: Number(form.quantity), unitCost: Number(form.unitCost) }], laborCost: Number(form.laborCost), packagingCost: Number(form.packagingCost), indirectCostPercent: Number(form.indirectCostPercent), profitMarginPercent: Number(form.profitMarginPercent) }); setResult(r); };
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  return <PageContainer><PageHeader title="Calculadora de preço" description="Custo + margem = preço sugerido" />
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Custos"><div className="grid gap-3 sm:grid-cols-2">
        <Input label="Qtd. insumo" type="number" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} /><Input label="Custo unitário" type="number" step="0.0001" value={form.unitCost} onChange={(e) => set('unitCost', e.target.value)} />
        <Input label="Rendimento" type="number" value={form.yieldQuantity} onChange={(e) => set('yieldQuantity', e.target.value)} /><Input label="Mão de obra" type="number" step="0.01" value={form.laborCost} onChange={(e) => set('laborCost', e.target.value)} />
        <Input label="Embalagem" type="number" step="0.01" value={form.packagingCost} onChange={(e) => set('packagingCost', e.target.value)} /><Input label="Indiretos %" type="number" value={form.indirectCostPercent} onChange={(e) => set('indirectCostPercent', e.target.value)} />
        <Input label="Margem %" type="number" value={form.profitMarginPercent} onChange={(e) => set('profitMarginPercent', e.target.value)} /><div className="flex items-end"><Button className="w-full" onClick={calc}>Calcular</Button></div>
      </div></Card>
      <Card title="Resultado">{result ? <div className="space-y-1 text-sm"><R l="Custo insumos" v={result.ingredientCost} /><R l="Embalagem" v={result.packagingCost} /><R l="Mão de obra" v={result.laborCost} /><R l="Indiretos" v={result.indirectCost} /><div className="border-t border-line pt-1"><R l="Custo total" v={result.totalCost} bold /></div><R l="Preço sugerido" v={result.suggestedSalePrice} bold /></div> : <p className="text-sm text-ink-muted">Preencha e calcule.</p>}</Card>
    </div></PageContainer>;
}
function R({ l, v, bold }: { l: string; v: string; bold?: boolean }) { return <div className={'flex justify-between ' + (bold ? 'font-semibold' : '')}><span className="text-ink-muted">{l}</span><span>{formatCurrency(v)}</span></div>; }
