'use client';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';

/** Cardápio (public online menu) administration. Full settings live in /settings; this gives a dedicated entry. */
export default function MenuSettingsPage() {
  return <PageContainer><PageHeader title="Cardápio" description="Cardápio público e pedidos online" /></PageContainer>;
}
