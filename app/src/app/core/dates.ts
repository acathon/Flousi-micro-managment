/**
 * Calendar days as 'YYYY-MM-DD' keys, in the phone's local time.
 * Day arithmetic goes through UTC dates so changes of the clock never shift a day.
 */

const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function timeKey(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toUtc(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(key: string, n: number): string {
  return fromUtc(toUtc(key) + n * DAY_MS);
}

/** Whole days from `from` to `to` (to - from). */
export function diffDays(to: string, from: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Same day of the month, n months later; the 31st becomes the month's last day. */
export function addMonths(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, lastDay)));
}

/** The salary day before `nextPayday`: the start of the current salary month. */
export function cycleStartFor(nextPayday: string): string {
  return addMonths(nextPayday, -1);
}

export function isValidDayKey(key: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(key) && fromUtc(toUtc(key)) === key;
}

/** Weekday (0 = Sunday) of a day key. */
export function weekday(key: string): number {
  return new Date(toUtc(key)).getUTCDay();
}
