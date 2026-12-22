import type {
  ConsultationMethod,
  DoctorAvailabilityRecord,
  GeneratedSlot,
  TimeSlotInterval,
} from '../types/database';

/**
 * Nepal Standard Time (Asia/Kathmandu) is UTC+05:45 year-round (no Daylight Saving Time).
 */
export const KATHMANDU_TIMEZONE = 'Asia/Kathmandu';
export const KATHMANDU_OFFSET_MINUTES = 5 * 60 + 45; // 345 minutes
const KATHMANDU_OFFSET_MS = KATHMANDU_OFFSET_MINUTES * 60 * 1000;

export const WEEKDAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const WEEKDAY_LABELS_NE = ['आइत', 'सोम', 'मङ्गल', 'बुध', 'बिहि', 'शुक्र', 'शनि'] as const;

export function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

export function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function minutesToTimeString(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Converts a local date ("YYYY-MM-DD") and time ("HH:MM") in Asia/Kathmandu to a UTC ISO string.
 */
export function kathmanduLocalToIso(dateKey: string, timeStr: string): string {
  const dMatch = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const mins = parseTimeToMinutes(timeStr);
  if (!dMatch || mins === null) {
    throw new Error(`Invalid Asia/Kathmandu date/time: ${dateKey} ${timeStr}`);
  }
  const year = Number(dMatch[1]);
  const month = Number(dMatch[2]) - 1;
  const day = Number(dMatch[3]);
  const hours = Math.floor(mins / 60);
  const minutes = mins % 60;
  const utcMs = Date.UTC(year, month, day, hours, minutes, 0, 0) - KATHMANDU_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/**
 * Returns local calendar dateKey ("YYYY-MM-DD") and weekday (0=Sun..6=Sat) in Asia/Kathmandu.
 */
export function getKathmanduDateParts(date: Date = new Date()): {
  dateKey: string;
  weekday: number;
  timeStr: string;
} {
  const shifted = new Date(date.getTime() + KATHMANDU_OFFSET_MS);
  const dateKey = `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
  const weekday = shifted.getUTCDay();
  const timeStr = `${pad2(shifted.getUTCHours())}:${pad2(shifted.getUTCMinutes())}`;
  return { dateKey, weekday, timeStr };
}

export function getKathmanduWeekday(dateKey: string): number {
  const dMatch = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dMatch) return 0;
  return new Date(Date.UTC(Number(dMatch[1]), Number(dMatch[2]) - 1, Number(dMatch[3]))).getUTCDay();
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const dMatch = dateKey.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dMatch) return dateKey;
  const ms = Date.UTC(Number(dMatch[1]), Number(dMatch[2]) - 1, Number(dMatch[3])) + days * 86400000;
  const next = new Date(ms);
  return `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())}`;
}

export function getNextKathmanduDateKeys(count: number, startDate: Date = new Date()): string[] {
  const { dateKey } = getKathmanduDateParts(startDate);
  const keys: string[] = [];
  for (let i = 0; i < count; i += 1) {
    keys.push(addDaysToDateKey(dateKey, i));
  }
  return keys;
}

export function formatKathmanduDate(iso: string, locale: 'en' | 'ne' = 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-US', {
    timeZone: KATHMANDU_TIMEZONE,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    weekday: 'short',
  }).format(d);
}

export function formatKathmanduTime(iso: string, locale: 'en' | 'ne' = 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ne' ? 'ne-NP' : 'en-US', {
    timeZone: KATHMANDU_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function formatKathmanduDateTime(iso: string, locale: 'en' | 'ne' = 'en'): string {
  return `${formatKathmanduDate(iso, locale)} · ${formatKathmanduTime(iso, locale)} NPT`;
}

function intervalsOverlap(aStartMs: number, aEndMs: number, bStartMs: number, bEndMs: number): boolean {
  return aStartMs < bEndMs && aEndMs > bStartMs;
}

/**
 * Generates concrete bookable slots in Asia/Kathmandu for a single calendar date,
 * respecting recurring schedules, one-time additions, unavailable exceptions, breaks,
 * occupied intervals, and current clock time.
 */
export function generateDoctorSlotsForDate(params: {
  dateKey: string;
  availability: readonly DoctorAvailabilityRecord[];
  bookedSlots: readonly TimeSlotInterval[];
  now?: Date;
  filterMethod?: ConsultationMethod;
}): GeneratedSlot[] {
  const { dateKey, availability, bookedSlots, now = new Date(), filterMethod } = params;
  const dow = getKathmanduWeekday(dateKey);
  const nowMs = now.getTime();

  const active = availability.filter((entry) => entry.is_active);

  // Full-day unavailable exception blocks the entire date
  const fullDayBlocked = active.some(
    (entry) =>
      entry.entry_type === 'exception_unavailable' &&
      entry.specific_date === dateKey &&
      !entry.start_time &&
      !entry.end_time
  );
  if (fullDayBlocked) return [];

  // Partial-day exceptions and breaks
  const blockedRanges: Array<[number, number]> = [];
  for (const entry of active) {
    if (entry.entry_type === 'exception_unavailable' && entry.specific_date === dateKey) {
      const s = parseTimeToMinutes(entry.start_time);
      const e = parseTimeToMinutes(entry.end_time);
      if (s !== null && e !== null && s < e) blockedRanges.push([s, e]);
    } else if (
      entry.entry_type === 'break' &&
      (entry.specific_date === dateKey || (entry.specific_date === null && entry.day_of_week === dow))
    ) {
      const s = parseTimeToMinutes(entry.start_time);
      const e = parseTimeToMinutes(entry.end_time);
      if (s !== null && e !== null && s < e) blockedRanges.push([s, e]);
    }
  }

  // Working windows (one-time for date + recurring for weekday)
  const windows = active.filter(
    (entry) =>
      (entry.entry_type === 'one_time' && entry.specific_date === dateKey) ||
      (entry.entry_type === 'recurring' && entry.day_of_week === dow)
  );

  const slotMap = new Map<string, GeneratedSlot>();

  for (const win of windows) {
    const startMin = parseTimeToMinutes(win.start_time);
    const endMin = parseTimeToMinutes(win.end_time);
    const step = Math.max(10, Math.min(120, win.slot_duration_minutes || 30));
    if (startMin === null || endMin === null || startMin >= endMin) continue;

    if (filterMethod && !win.consultation_methods.includes(filterMethod)) {
      continue;
    }

    for (let cursor = startMin; cursor + step <= endMin; cursor += step) {
      const slotEnd = cursor + step;
      const blockedByBreak = blockedRanges.some(([bS, bE]) => cursor < bE && slotEnd > bS);
      if (blockedByBreak) continue;

      const startTime = minutesToTimeString(cursor);
      const endTime = minutesToTimeString(slotEnd);
      const startIso = kathmanduLocalToIso(dateKey, startTime);
      const endIso = kathmanduLocalToIso(dateKey, endTime);
      const startMs = Date.parse(startIso);
      const endMs = Date.parse(endIso);

      const occupied = bookedSlots.some((b) =>
        intervalsOverlap(startMs, endMs, Date.parse(b.scheduled_start), Date.parse(b.scheduled_end))
      );

      const existing = slotMap.get(startIso);
      if (existing) {
        const mergedMethods = Array.from(new Set([...existing.methods, ...win.consultation_methods]));
        existing.methods = mergedMethods;
        existing.occupied = existing.occupied || occupied;
      } else {
        slotMap.set(startIso, {
          dateKey,
          startTime,
          endTime,
          startIso,
          endIso,
          methods: [...win.consultation_methods],
          occupied,
          isPast: startMs <= nowMs,
        });
      }
    }
  }

  return Array.from(slotMap.values()).sort((a, b) => a.startIso.localeCompare(b.startIso));
}
