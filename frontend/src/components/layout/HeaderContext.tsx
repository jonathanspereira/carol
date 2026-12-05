'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export interface PageHeaderState { title?: string; action?: React.ReactNode; headerSearch?: React.ReactNode; }
interface HeaderCtx { state: PageHeaderState; setHeader: (s: PageHeaderState) => void; clearHeader: () => void; }

const Ctx = createContext<HeaderCtx | null>(null);
export function useHeaderCtx(): HeaderCtx { const c = useContext(Ctx); if (!c) throw new Error('useHeaderCtx inside HeaderProvider'); return c; }

export function HeaderProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PageHeaderState>({});
  const setHeader = useCallback((s: PageHeaderState) => setState(s), []);
  const clearHeader = useCallback(() => setState({}), []);
  const value = useMemo(() => ({ state, setHeader, clearHeader }), [state, setHeader, clearHeader]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Pages call this to set their dynamic header title + per-page action button. */
export function useSetPageHeader(state: PageHeaderState): void {
  const { setHeader, clearHeader } = useHeaderCtx();
  useEffect(() => { setHeader(state); return () => clearHeader(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
}
