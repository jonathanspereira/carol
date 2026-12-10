import { API_BASE_URL } from '@/config';
import { ApiError } from '@/lib/api';
import type {
  OrderType,
  PublicCreateOrderPayload,
  PublicMenuResponse,
  PublicOrderItemPayload,
  PublicOrderTrackingResponse,
  PublicProductDetail,
  PublicQuoteResponse,
} from '@/types/public-menu';

async function publicFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
    cache: 'no-store',
  });

  const text = await res.text();
  const json = text ? JSON.parse(text) : undefined;
  if (!res.ok) {
    const message =
      (json?.message && (Array.isArray(json.message) ? json.message.join(', ') : json.message)) ||
      `Erro ${res.status}`;
    throw new ApiError(message, res.status, json);
  }
  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: T }).data;
  }
  return json as T;
}

export const publicMenuApi = {
  getMenu: (slug: string) =>
    publicFetch<PublicMenuResponse>(`/public/menus/${encodeURIComponent(slug)}`),

  getProduct: (slug: string, productId: string) =>
    publicFetch<PublicProductDetail>(
      `/public/menus/${encodeURIComponent(slug)}/products/${encodeURIComponent(productId)}`,
    ),

  quoteCart: (slug: string, orderType: OrderType, items: PublicOrderItemPayload[], neighborhood?: string, couponCode?: string) =>
    publicFetch<PublicQuoteResponse>(`/public/menus/${encodeURIComponent(slug)}/quote`, {
      method: 'POST',
      body: JSON.stringify({ orderType, items, ...(neighborhood?.trim() ? { neighborhood: neighborhood.trim() } : {}), ...(couponCode?.trim() ? { couponCode: couponCode.trim() } : {}) }),
    }),

  createOrder: (slug: string, payload: PublicCreateOrderPayload) =>
    publicFetch<PublicOrderTrackingResponse>(
      `/public/menus/${encodeURIComponent(slug)}/orders`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  getOrderTracking: (trackingToken: string) =>
    publicFetch<PublicOrderTrackingResponse>(
      `/public/orders/${encodeURIComponent(trackingToken)}`,
    ),
};
