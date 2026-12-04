'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
export default function ExpensesPage() { return <PageContainer><PageHeader title="Despesas" description="Despesas operacionais e financeiras" /><Card><p className="text-sm text-ink-muted">Registre despesas por categoria. Use Investimentos para equipamentos e aportes.</p></Card></PageContainer>; }
