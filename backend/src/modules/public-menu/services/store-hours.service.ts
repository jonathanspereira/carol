import { Injectable } from '@nestjs/common';

export interface BusinessHourEntry {
  day: number | string;
  open?: string;
  close?: string;
  enabled?: boolean;
  closed?: boolean;
  /** optional single break period within the day (e.g. lunch) */
  breakOpen?: string;
  breakClose?: string;
}

export interface StoreOperatingStatus {
  isOpen: boolean;
  acceptingOrders: boolean;
  reason: string | null;
  nextOpeningLabel: string | null;
  schedule: Array<{ dayIndex: number; dayLabel: string; open: string; close: string; enabled: boolean }>;
}

const DAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const WEEKDAY_MAP: Record<string, number> = {
  '0': 0, sun: 0, sunday: 0, dom: 0, domingo: 0,
  '1': 1, mon: 1, monday: 1, seg: 1, segunda: 1, 'segunda-feira': 1,
  '2': 2, tue: 2, tuesday: 2, ter: 2, terca: 2, terça: 2, 'terca-feira': 2, 'terça-feira': 2,
  '3': 3, wed: 3, wednesday: 3, qua: 3, quarta: 3, 'quarta-feira': 3,
  '4': 4, thu: 4, thursday: 4, qui: 4, quinta: 4, 'quinta-feira': 4,
  '5': 5, fri: 5, friday: 5, sex: 5, sexta: 5, 'sexta-feira': 5,
  '6': 6, sat: 6, saturday: 6, sab: 6, sabado: 6, sábado: 6,
};

function parseDayIndex(day: number | string): number | null {
  if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) return day;
  const key = String(day).trim().toLowerCase();
  return key in WEEKDAY_MAP ? WEEKDAY_MAP[key] : null;
}

function parseMinutes(hhmm?: string): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function getLocalDate(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function parseClosedDates(raw: unknown): Set<string> { return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string').map((x) => x.trim()) : []); }

function getLocalClock(now: Date, timeZone: string): { dayIndex: number; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const weekday = parts.find((p) => p.type === 'weekday')?.value.toLowerCase() ?? 'mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const dayIndex = WEEKDAY_MAP[weekday] ?? 0;
  return { dayIndex, minutes: hour * 60 + minute };
}

@Injectable()
export class StoreHoursService {
  evaluate(
    opts: {
      publicMenuEnabled: boolean;
      acceptingPublicOrders: boolean;
      storePaused?: boolean;
      storePauseReason?: string | null;
      businessHoursJson: unknown;
      closedDatesJson?: unknown;
      timezone?: string | null;
    },
    now = new Date(),
  ): StoreOperatingStatus {
    const timezone = opts.timezone || 'America/Recife';
    const rawEntries = Array.isArray(opts.businessHoursJson) ? (opts.businessHoursJson as BusinessHourEntry[]) : [];
    const normalized = rawEntries
      .map((entry) => {
        const dayIndex = parseDayIndex(entry.day);
        if (dayIndex === null) return null;
        const openMin = parseMinutes(entry.open);
        const closeMin = parseMinutes(entry.close);
        const enabled = entry.closed === true ? false : entry.enabled !== false && openMin !== null && closeMin !== null;
        const breakOpenMin = parseMinutes(entry.breakOpen);
        const breakCloseMin = parseMinutes(entry.breakClose);
        return {
          dayIndex,
          dayLabel: DAY_LABELS[dayIndex],
          open: entry.open ?? '08:00',
          close: entry.close ?? '18:00',
          openMin,
          closeMin,
          breakOpenMin: breakOpenMin !== null && breakCloseMin !== null && breakCloseMin > breakOpenMin ? breakOpenMin : null,
          breakCloseMin: breakOpenMin !== null && breakCloseMin !== null && breakCloseMin > breakOpenMin ? breakCloseMin : null,
          enabled,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => a.dayIndex - b.dayIndex);

    const schedule = normalized.map(({ dayIndex, dayLabel, open, close, enabled }) => ({
      dayIndex,
      dayLabel,
      open,
      close,
      enabled,
    }));

    if (!opts.publicMenuEnabled) {
      return {
        isOpen: false,
        acceptingOrders: false,
        reason: 'O cardápio online está temporariamente indisponível.',
        nextOpeningLabel: null,
        schedule,
      };
    }

    // Temporary closures / holidays: specific store-local dates where the store is closed.
    const closedDates = parseClosedDates(opts.closedDatesJson);
    const localDate = getLocalDate(now, timezone);
    if (closedDates.has(localDate)) {
      return { isOpen: false, acceptingOrders: false, reason: 'Estabelecimento fechado nesta data.', nextOpeningLabel: null, schedule };
    }

    // When no schedule is configured, store is considered open if acceptingPublicOrders is true.
    let isOpen = true;
    let nextOpeningLabel: string | null = null;

    if (normalized.length > 0) {
      const clock = getLocalClock(now, timezone);
      const prevDay = (clock.dayIndex + 6) % 7;

      const todayEntries = normalized.filter((e) => e.dayIndex === clock.dayIndex && e.enabled);
      const prevEntries = normalized.filter((e) => e.dayIndex === prevDay && e.enabled);

      const onBreak = (e: { breakOpenMin: number | null; breakCloseMin: number | null }) => e.breakOpenMin !== null && e.breakCloseMin !== null && clock.minutes >= e.breakOpenMin && clock.minutes < e.breakCloseMin;
      const openInToday = todayEntries.some((e) => {
        if (e.openMin === null || e.closeMin === null) return false;
        if (onBreak(e)) return false;
        if (e.closeMin >= e.openMin) return clock.minutes >= e.openMin && clock.minutes < e.closeMin;
        return clock.minutes >= e.openMin; // overnight window started today
      });

      const openFromYesterday = prevEntries.some((e) => {
        if (e.openMin === null || e.closeMin === null) return false;
        return e.closeMin < e.openMin && clock.minutes < e.closeMin;
      });

      isOpen = openInToday || openFromYesterday;

      if (!isOpen) {
        nextOpeningLabel = this.findNextOpening(normalized, clock);
      }
    }

    if (!isOpen) {
      return {
        isOpen: false,
        acceptingOrders: false,
        reason: 'Estabelecimento fechado no momento.',
        nextOpeningLabel,
        schedule,
      };
    }

    if (opts.storePaused) {
      return {
        isOpen: true,
        acceptingOrders: false,
        reason: opts.storePauseReason ? `Loja temporariamente pausada: ${opts.storePauseReason}` : 'A loja está temporariamente pausada e não está recebendo novos pedidos.',
        nextOpeningLabel,
        schedule,
      };
    }

    if (!opts.acceptingPublicOrders) {
      return {
        isOpen: true,
        acceptingOrders: false,
        reason: 'A loja pausou temporariamente o recebimento de pedidos online.',
        nextOpeningLabel,
        schedule,
      };
    }

    return {
      isOpen: true,
      acceptingOrders: true,
      reason: null,
      nextOpeningLabel: null,
      schedule,
    };
  }

  private findNextOpening(
    entries: Array<{ dayIndex: number; dayLabel: string; open: string; openMin: number | null; enabled: boolean }>,
    clock: { dayIndex: number; minutes: number },
  ): string | null {
    for (let offset = 0; offset < 7; offset++) {
      const targetDay = (clock.dayIndex + offset) % 7;
      const candidates = entries
        .filter((e) => e.dayIndex === targetDay && e.enabled && e.openMin !== null)
        .sort((a, b) => (a.openMin ?? 0) - (b.openMin ?? 0));
      for (const c of candidates) {
        if (offset === 0 && (c.openMin ?? 0) <= clock.minutes) continue;
        if (offset === 0) return `Abre hoje às ${c.open}`;
        if (offset === 1) return `Abre amanhã às ${c.open}`;
        return `Abre ${c.dayLabel.toLowerCase()} às ${c.open}`;
      }
    }
    return null;
  }
}
