'use client';
import { useAuth } from '@/features/auth/AuthProvider';
// Frontend presentation only — backend enforces. Hides UI when permission missing.
export function RequirePermission({ permission, children, fallback = null }: { permission: string; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { hasPermission } = useAuth();
  return hasPermission(permission) ? <>{children}</> : <>{fallback}</>;
}
