'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoadingState } from '@/components/ui/States';
import { useAuth } from '@/features/auth/AuthProvider';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading) return <LoadingState label="Carregando..." />;
  if (!user) return <LoadingState label="Redirecionando..." />;
  return <AppLayout>{children}</AppLayout>;
}
