'use client';
import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/format';

const CHANNELS = [
  { key: 'DELIVERY', label: 'Entrega' },
  { key: 'PICKUP', label: 'Retirada' },
  { key: 'IFOOD', label: 'iFood' },
  { key: 'FOOD_99', label: '99Food' },
  { key: 'KEETA', label: 'Keeta' },
] as const;

export function ChannelPricingEditor({ productId, initialPrices, basePrice }: {
  productId: string;
  initialPrices: Record<string, number | string>;
  basePrice: number;
}) {
  const [prices, setPrices] = useState<Record<string, string>>({});
  const qc = useQueryClient();
  const { success, error } = useToast();

  useEffect(() => {
    setPrices(Object.fromEntries(CHANNELS.map(({ key }) => [key, String(initialPrices?.[key] ?? basePrice)])));
  }, [initialPrices, basePrice]);

  const save = useMutation({
    mutationFn: () => api.patch(`/products/${productId}`, {
      channelPrices: Object.fromEntries(CHANNELS.map(({ key }) => [key, Math.max(0, Number(prices[key] || 0))])),
    }),
    onSuccess: () => {
      success('Preços por canal atualizados');
      qc.invalidateQueries({ queryKey: ['product', productId] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (e) => error(e instanceof Error ? e.message : 'Não foi possível salvar os preços'),
  });

  return <Card title="Preços de venda por canal"><p className="mb-3 text-xs text-ink-muted">Cada canal possui um preço independente. O preço principal do produto não é alterado.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {CHANNELS.map(({ key, label }) => {
        const price = Number(prices[key] || 0);
        const difference = price - basePrice;
        return <div key={key} className="space-y-1">
          <Input label={`${label} (R$)`} type="number" min="0" step="0.01" value={prices[key] ?? ''} onChange={(e) => setPrices((p) => ({ ...p, [key]: e.target.value }))} />
          <p className="text-xs text-ink-muted">Diferença para preço principal: {formatCurrency(difference)}</p>
        </div>;
      })}
    </div>
    <div className="mt-4 flex justify-end"><Button loading={save.isPending} onClick={() => save.mutate()}>Salvar preços</Button></div>
  </Card>;
}
