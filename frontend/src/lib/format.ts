import { DEFAULT_CURRENCY, DEFAULT_LOCALE, DEFAULT_TIMEZONE } from '@/config';

// Brazilian formatting: pt-BR, BRL, America/Recife (configurable per company).
const locale = DEFAULT_LOCALE;

export function formatCurrency(value: number | string | null | undefined, currency = DEFAULT_CURRENCY): string {
  const num = typeof value === 'string' ? Number(value) : value ?? 0;
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number.isFinite(num) ? num : 0);
}

export function formatNumber(value: number | string | null | undefined, maximumFractionDigits = 2): string {
  const num = typeof value === 'string' ? Number(value) : value ?? 0;
  return new Intl.NumberFormat(locale, { maximumFractionDigits }).format(Number.isFinite(num) ? num : 0);
}

export function formatDate(value: string | number | Date | null | undefined, timezone = DEFAULT_TIMEZONE): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone: timezone }).format(d);
}

export function formatDateTime(value: string | number | Date | null | undefined, timezone = DEFAULT_TIMEZONE): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short', timeZone: timezone }).format(d);
}

export function formatPercent(value: number | string | null | undefined): string {
  const num = typeof value === 'string' ? Number(value) : value ?? 0;
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format((Number.isFinite(num) ? num : 0) / 100);
}
