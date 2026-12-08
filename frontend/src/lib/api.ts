import { API_BASE_URL } from '@/config';
export class ApiError extends Error { status: number; body: unknown; constructor(m: string, s: number, b: unknown) { super(m); this.status = s; this.body = b; } }
let accessToken: string | null = null; export function setAccessToken(t: string | null): void { accessToken = t; }
let csrfTokenCache: string | null = null;
function readCookie(name: string): string | null { if (typeof document === 'undefined') return null; const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; }
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];
interface RequestOptions { method?: string; body?: unknown; headers?: Record<string, string>; }
async function rawRequest(path: string, opts: RequestOptions, retry = true): Promise<Response> { const headers: Record<string, string> = { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers ?? {}) }; if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const method = (opts.method ?? 'GET').toUpperCase(); if (!SAFE_METHODS.includes(method)) { const csrf = readCookie('carol_csrf') ?? csrfTokenCache ?? (await obtainCsrfToken()); if (csrf) headers['X-CSRF-Token'] = csrf; } const res = await fetch(`${API_BASE_URL}${path}`, { method: opts.method ?? 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'include' }); if (res.status === 401 && retry && !path.startsWith('/auth/')) { if (await tryRefresh()) return rawRequest(path, opts, false); } return res; }
async function obtainCsrfToken(): Promise<string | null> {
  const fromCookie = readCookie('carol_csrf'); if (fromCookie) return fromCookie; if (csrfTokenCache) return csrfTokenCache;
  try { const res = await fetch(`${API_BASE_URL}/auth/csrf`, { credentials: 'include' }); const json = await res.json(); const token = json?.data?.csrfToken ?? json?.csrfToken ?? readCookie('carol_csrf'); if (token) { csrfTokenCache = token; return token; } } catch { /* fall through */ }
  return readCookie('carol_csrf');
}

async function tryRefresh(): Promise<boolean> { try { const csrf = readCookie('carol_csrf') ?? csrfTokenCache ?? (await obtainCsrfToken()); const res = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(csrf ? { 'X-CSRF-Token': csrf } : {}) }, credentials: 'include', body: '{}' }); if (!res.ok) return false; const json = await res.json(); const token = json?.data?.accessToken ?? json?.accessToken; if (token) { setAccessToken(token); return true; } return false; } catch { return false; } }
export async function apiRequest<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> { const res = await rawRequest(path, opts); if (res.status === 204) return undefined as T; const text = await res.text(); const json = text ? JSON.parse(text) : undefined; if (!res.ok) { const message = (json?.message && (Array.isArray(json.message) ? json.message.join(', ') : json.message)) || `Erro ${res.status}`; throw new ApiError(message, res.status, json); } if (json && typeof json === 'object' && 'data' in json) return (json as { data: T }).data; return json as T; }
export const api = { get: <T>(p: string) => apiRequest<T>(p), post: <T>(p: string, b?: unknown) => apiRequest<T>(p, { method: 'POST', body: b }), patch: <T>(p: string, b?: unknown) => apiRequest<T>(p, { method: 'PATCH', body: b }), put: <T>(p: string, b?: unknown) => apiRequest<T>(p, { method: 'PUT', body: b }), delete: <T>(p: string) => apiRequest<T>(p, { method: 'DELETE' }) };
