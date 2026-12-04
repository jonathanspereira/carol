'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Switch } from '@/components/ui/Switch';
export default function HalfAndHalfPage() {
  return <PageContainer><PageHeader title="Meio a meio" description="Configuração de pizzas meio a meio" />
    <Card title="Regras"><div className="space-y-3 text-sm">
      <p>Preço final = (sabor A + sabor B) / 2. Custo = (custo A × 0.5) + (custo B × 0.5). Ingredientes compartilhados não são duplicados.</p>
      <Switch label="Permitir meio a meio" checked onCheckedChange={() => undefined} /><Switch label="Permitir borda opcional" checked onCheckedChange={() => undefined} /><Switch label="Permitir adicionais" checked onCheckedChange={() => undefined} />
      <p className="text-ink-muted">Suporta tamanhos e personalizações; preço e custo são recalculados e validados pelo backend com snapshot histórico.</p>
    </div></Card></PageContainer>;
}
