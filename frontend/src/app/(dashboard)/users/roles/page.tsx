'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
export default function RolesPage() { return <PageContainer><PageHeader title="Papéis e permissões" description="OWNER, ADMIN, MANAGER, CASHIER, ATTENDANT, PRODUCTION, FINANCIAL" /><Card><p className="text-sm text-ink-muted">Permissões granulares (ex.: orders.create, cash.close, financial.view) são validadas exclusivamente no backend.</p></Card></PageContainer>; }
