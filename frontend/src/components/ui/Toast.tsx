'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
interface Toast { id: number; type: ToastType; message: string; }
interface ToastCtx { toast: (message: string, type?: ToastType) => void; success: (m: string) => void; error: (m: string) => void; }

const Ctx = createContext<ToastCtx | null>(null);
export function useToast(): ToastCtx { const c = useContext(Ctx); if (!c) throw new Error('useToast must be inside ToastProvider'); return c; }

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((message: string, type: ToastType = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  const value: ToastCtx = { toast, success: (m) => toast(m, 'success'), error: (m) => toast(m, 'error') };
  const icon = { success: <CheckCircle2 className="h-5 w-5 text-success" />, error: <XCircle className="h-5 w-5 text-danger" />, info: <Info className="h-5 w-5 text-info" /> };
  return <Ctx.Provider value={value}>{children}
    <div className="fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className="flex items-start gap-2 rounded-lg border border-line bg-white p-3 shadow-pop"><span>{icon[t.type]}</span><p className="flex-1 text-sm text-ink">{t.message}</p><button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Fechar"><X className="h-4 w-4 text-ink-subtle" /></button></div>)}
    </div></Ctx.Provider>;
}
