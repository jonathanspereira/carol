'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { API_BASE_URL } from '@/config';
type Summary = { balance: number; lifetimeEarned: number; lifetimeRedeemed: number; reward: { points: number; discountValue: number }; rewards: Array<{ id: string; title: string; description?: string | null; pointsCost: number; discountValue: string | number; active: boolean }>; transactions: Array<{ id: string; type: string; points: number; description: string; createdAt: string }> };
async function request<T>(path: string, token?: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(Array.isArray(json.message) ? json.message.join(', ') : json.message || 'Não foi possível concluir a operação.');
  return json?.data ?? json;
}
export function CustomerAccountPanel({ slug }: { slug: string }) {
  const storageKey = `carol_customer_${slug}`;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login'|'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const saved = sessionStorage.getItem(storageKey);
    if (saved) { setToken(saved); request<Summary>('/customer-account/me', saved).then(setSummary).catch(() => { sessionStorage.removeItem(storageKey); setToken(''); }); }
  }, [storageKey]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const path = `/public/menus/${encodeURIComponent(slug)}/customer-auth/${mode}`;
      const result = await request<{ accessToken: string }>(path, undefined, mode === 'register' ? { name, phone, password } : { phone, password });
      sessionStorage.setItem(storageKey, result.accessToken); setToken(result.accessToken);
      setSummary(await request<Summary>('/customer-account/me', result.accessToken));
      setPassword('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Erro ao acessar sua conta.'); }
    finally { setBusy(false); }
  }
  async function redeem(rewardId: string) {
    if (!token) return; setBusy(true); setError(''); setCouponCode('');
    try { const result = await request<{ couponCode: string }>('/customer-account/me/redeem', token, { rewardId }); setCouponCode(result.couponCode); setSummary(await request<Summary>('/customer-account/me', token)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível resgatar.'); }
    finally { setBusy(false); }
  }
  function logout() { sessionStorage.removeItem(storageKey); setToken(''); setSummary(null); setMode('login'); }
  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-brand-200 bg-brand-50 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-100">
      {token ? 'Minha fidelidade' : 'Entrar / Cadastrar'}
    </button>
    {open && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Minha conta">
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold text-ink">Minha conta</h2><button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-ink-muted hover:bg-surface-muted">Fechar</button></div>
        {token && summary ? <div className="space-y-4">
          <div className="rounded-lg bg-brand-50 p-4"><p className="text-sm text-brand-700">Seu saldo de pontos</p><p className="text-3xl font-bold text-brand-800">{summary.balance} pontos</p><p className="mt-1 text-xs text-brand-700">{summary.reward.points} pontos = R$ {summary.reward.discountValue.toFixed(2)} de desconto (benefício informativo)</p></div>
          <div className="flex justify-between text-sm"><span className="text-ink-muted">Pontos acumulados</span><strong>{summary.lifetimeEarned}</strong></div>
          <div className="flex justify-between text-sm"><span className="text-ink-muted">Pontos resgatados</span><strong>{summary.lifetimeRedeemed}</strong></div>
          {couponCode && <div className="rounded-lg border border-brand-200 bg-brand-50 p-3"><p className="text-sm font-semibold text-brand-800">Seu cupom de desconto</p><p className="my-1 text-xl font-bold tracking-wider text-brand-900">{couponCode}</p><p className="text-xs text-brand-700">Informe este código ao finalizar seu pedido. Uso único.</p></div>}
          <h3 className="font-semibold text-ink">Trocar pontos por desconto</h3>
          {summary.rewards?.filter(r => r.active).map(r => <div key={r.id} className="flex items-center justify-between gap-3 rounded-md border border-line p-3"><div><strong className="text-sm">{r.title}</strong><p className="text-xs text-ink-muted">{r.pointsCost} pontos · R$ {Number(r.discountValue).toFixed(2)}</p></div><button type="button" disabled={busy || summary.balance < r.pointsCost} onClick={() => redeem(r.id)} className="rounded-md bg-brand-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Resgatar</button></div>)}
          <h3 className="font-semibold text-ink">Movimentações recentes</h3>
          {summary.transactions.length ? summary.transactions.map(item => <div key={item.id} className="flex justify-between gap-3 border-b border-line py-2 text-sm"><span>{item.description}</span><strong className={item.points >= 0 ? 'text-success' : 'text-danger'}>{item.points > 0 ? '+' : ''}{item.points}</strong></div>) : <p className="text-sm text-ink-muted">Você ainda não possui movimentações.</p>}
          <button type="button" onClick={logout} className="w-full rounded-md border border-line px-4 py-2 text-sm font-medium">Sair da conta</button>
        </div> : <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-ink-muted">{mode === 'register' ? 'Crie sua conta para acompanhar seus pontos. O cadastro é opcional.' : 'Entre para acompanhar seus pontos e suas compras.'}</p>
          {mode === 'register' && <label className="block text-sm">Nome<input required minLength={2} value={name} onChange={e => setName(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2" /></label>}
          <label className="block text-sm">Telefone com DDD<input required minLength={10} value={phone} onChange={e => setPhone(e.target.value)} placeholder="(81) 99999-9999" className="mt-1 w-full rounded-md border border-line px-3 py-2" /></label>
          <label className="block text-sm">Senha<input required minLength={8} type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-md border border-line px-3 py-2" /></label>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <button disabled={busy} className="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Aguarde...' : mode === 'register' ? 'Criar minha conta' : 'Entrar'}</button>
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} className="w-full text-sm font-medium text-brand-700">{mode === 'login' ? 'Ainda não tenho conta · Cadastrar' : 'Já tenho conta · Entrar'}</button>
        </form>}
      </div>
    </div>}
  </>;
}
