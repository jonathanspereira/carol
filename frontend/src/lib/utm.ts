'use client';

/** UTM attribution capture + persistence for the public menu checkout. */

export const UTM_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
export type UtmParam = (typeof UTM_PARAMS)[number];

function key(slug: string): string { return `carol_public_utm_${slug || 'menu'}`; }
function readStored(slug: string): Record<string, string> { if (typeof window === 'undefined') return {}; try { const raw = window.sessionStorage.getItem(key(slug)); return raw ? (JSON.parse(raw) as Record<string, string>) : {}; } catch { return {}; } }
function writeStored(slug: string, data: Record<string, string>): void { if (typeof window === 'undefined') return; try { window.sessionStorage.setItem(key(slug), JSON.stringify(data)); } catch { /* ignore */ } }

/** Capture UTM query params into session storage; merge with any stored attribution. Returns stored map. */
export function captureUtmFromLocation(slug: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const params = new URLSearchParams(window.location.search); const incoming: Record<string, string> = {};
  for (const k of UTM_PARAMS) { const v = params.get(k); if (v && v.trim()) incoming[k] = v.trim().slice(0, 160); }
  const stored = readStored(slug); const merged = { ...stored, ...incoming };
  if (Object.keys(incoming).length) writeStored(slug, merged); else if (!Object.keys(stored).length) writeStored(slug, merged);
  return merged;
}

/** Read attribution for checkout; keys are converted to `utmSource`, `utmMedium`, ... plus snake_case aliases. */
export function readUtmAttribution(slug: string): Record<string, string> { const stored = readStored(slug); const out: Record<string, string> = {}; if (stored.utm_source) out.utmSource = stored.utm_source; if (stored.utm_medium) out.utmMedium = stored.utm_medium; if (stored.utm_campaign) out.utmCampaign = stored.utm_campaign; if (stored.utm_content) out.utmContent = stored.utm_content; if (stored.utm_term) out.utmTerm = stored.utm_term; return out; }
