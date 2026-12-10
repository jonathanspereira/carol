'use client';
import { useAuth } from '@/features/auth/AuthProvider';
import { AdminStore } from '@/features/settings/AdminStore';
import { Card } from '@/components/ui/Card';

export default function AdminLojaPage() {
  const { hasPermission } = useAuth();
  if (!hasPermission('settings.view')) {
    return <div className="p-6"><Card title="Acesso restrito"><p className="text-sm text-ink-muted">Você não tem permissão para acessar Administrar Loja.</p></Card></div>;
  }
  return <AdminStore />;
}
