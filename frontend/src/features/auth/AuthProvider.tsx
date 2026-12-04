'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAccessToken } from '@/lib/api';

export interface AuthUser { userId: string; companyId: string; email: string; name: string; roles: string[]; permissions: string[]; }
interface AuthCtx {
  user: AuthUser | null; loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerCompany: (data: Record<string, unknown>) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (p: string) => boolean;
  hasRole: (r: string) => boolean;
}

const Ctx = createContext<AuthCtx | null>(null);
export function useAuth(): AuthCtx { const c = useContext(Ctx); if (!c) throw new Error('useAuth must be inside AuthProvider'); return c; }

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // attempt silent refresh on mount (httpOnly cookie)
    api.post<{ accessToken: string; user: AuthUser }>('/auth/refresh', {})
      .then((data) => { setAccessToken(data.accessToken); setUser(data.user); })
      .catch(() => { setAccessToken(null); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.post<{ accessToken: string; user: AuthUser }>('/auth/login', { email, password });
    setAccessToken(data.accessToken); setUser(data.user);
  }, []);

  const registerCompany = useCallback(async (data: Record<string, unknown>) => {
    const res = await api.post<{ accessToken: string; user: AuthUser }>('/auth/register-company', data);
    setAccessToken(res.accessToken); setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout', {}); } catch { /* ignore */ }
    setAccessToken(null); setUser(null);
  }, []);

  const value = useMemo<AuthCtx>(() => ({
    user, loading, login, registerCompany, logout,
    hasPermission: (p) => !!user?.permissions.includes(p) || !!user?.roles.includes('OWNER'),
    hasRole: (r) => !!user?.roles.includes(r)
  }), [user, loading, login, registerCompany, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
