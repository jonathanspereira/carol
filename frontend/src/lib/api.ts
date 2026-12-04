import { API_BASE_URL } from '@/config';

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(message: string, status: number, body: unknown) { super(message); this.status = status; this.body = body; }
}

let accessToken: string | null = null;
export function setAccessToken(t: string | null): void { accessToken = t; }
export function getAccessToken(): string | null { return accessToken; }

interface RequestOptions { method?: string; body?: unknown; headers?: Record<string, string>; signal?: AbortSignal; }

async function rawRequest(path: string, opts: RequestOptions, retry = true): Promise<Response> {
  const headers: Record<string, string> = { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(opts.headers ?? {}) };
  if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
  const res = await fetch(`${API_BASE_URL}${path}`, { method: opts.method ?? 'GET', headers, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'include', signal: opts.signal });
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    const refreshed = await tryRefresh();
    if (refreshed) return rawRequest(path, opts, false);
  }
  return res;
}

async function tryRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({}) });
    if (!res.ok) return false;
    const json = await res.json();
    const token = json?.data?.accessToken ?? json?.accessToken;
    if (token) { setAccessToken(token); return true; }
    return false;
  } catch { return false; }
}

export async function apiRequest<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await rawRequest(path, opts);
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const json = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const message = (json?.message && (Array.isArray(json.message) ? json.message.join(', ') : json.message)) || `Erro ${res.status}`;
    throw new ApiError(message, res.status, json);
  }
  // backend wraps in { success, data, timestamp }
  if (json && typeof json === 'object' && 'data' in json) return (json as { data: T }).data;
  return json as T;
}

export const api = {
  get: <T>(path: string) => apiRequest<T>(path),
  post: <T>(path: string, body?: unknown, headers?: Record<string, string>) => apiRequest<T>(path, { method: 'POST', body, headers }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  delete: <T>(path: string) => apiRequest<T>(path, { method: 'DELETE' })
};
