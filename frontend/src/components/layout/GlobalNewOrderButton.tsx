'use client';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/AuthProvider';

// Available from EVERY authenticated screen.
export function GlobalNewOrderButton() {
  const { hasPermission } = useAuth();
  if (!hasPermission('orders.create')) return null;
  return <Link href="/orders/new"><Button size="sm" icon={<Plus className="h-4 w-4" />}>+ NOVO PEDIDO</Button></Link>;
}
