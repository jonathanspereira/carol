import { BadRequestException } from '@nestjs/common';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const DEFAULT_TIMEZONE = 'America/Recife';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Strict `YYYY-MM-DD` real-calendar-date check. */
export function isValidLocalDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function todayLocal(tz: string, now = new Date()): string { return formatInTimeZone(now, tz || DEFAULT_TIMEZONE, 'yyyy-MM-dd'); }

export function addDaysLocal(dateStr: string, days: number): string { const [y, m, d] = dateStr.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1, d)); dt.setUTCDate(dt.getUTCDate() + days); return dt.toISOString().slice(0, 10); }

/** Local date `YYYY-MM-DD` + `HH:mm` in `tz` → UTC instant. */
export function zonedToUtc(localDate: string, localTime: string, tz: string): Date { return fromZonedTime(`${localDate}T${localTime}:00`, tz || DEFAULT_TIMEZONE); }

export interface ResolvedRange { start: Date; end: Date; fromLocal: string; toLocal: string; timezone: string; }

/**
 * Convert inclusive store-local `from`/`to` calendar dates into a half-open UTC range:
 * `gte start`, `lt end` where `end` = start-of-day of `to + 1 day` in store timezone.
 */
export function resolveDateRange(opts: { from?: string | null; to?: string | null; timezone?: string | null; defaultDays?: number } = {}): ResolvedRange {
  const tz = opts.timezone || DEFAULT_TIMEZONE;
  const today = todayLocal(tz);
  let from = (opts.from ?? '').trim();
  let to = (opts.to ?? '').trim();
  if (!from && !to) { from = addDaysLocal(today, -(opts.defaultDays ?? 30)); to = today; }
  else if (!from) from = to;
  else if (!to) to = from;
  if (!isValidLocalDate(from)) throw new BadRequestException(`Data inicial inválida: ${from}. Use YYYY-MM-DD.`);
  if (!isValidLocalDate(to)) throw new BadRequestException(`Data final inválida: ${to}. Use YYYY-MM-DD.`);
  if (from > to) throw new BadRequestException('Data inicial não pode ser posterior à data final.');
  const start = zonedToUtc(from, '00:00', tz);
  const end = zonedToUtc(addDaysLocal(to, 1), '00:00', tz); // exclusive
  return { start, end, fromLocal: from, toLocal: to, timezone: tz };
}

/** Every local date in `[from,to]`. */
export function localDatesInRange(fromLocal: string, toLocal: string): string[] { const out: string[] = []; let cur = fromLocal; let guard = 0; while (cur <= toLocal && guard < 800) { out.push(cur); cur = addDaysLocal(cur, 1); guard++; } return out; }
