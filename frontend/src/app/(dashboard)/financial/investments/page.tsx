'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
export default function InvestmentsPage() { return <PageContainer><PageHeader title="Investimentos" description="Aportes pessoais e reembolsos" /><Card><p className="text-sm text-ink-muted">Investimentos são separados da receita; reembolsos reduzem o saldo em aberto.</p></Card></PageContainer>; }
