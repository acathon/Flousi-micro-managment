/**
 * Season funds: Ramadan, Aïd el-Kebir, the school year start and summer each cost more than a
 * normal month. Flousi saves a little for each, every month, so the season never empties the
 * salary. Pure functions.
 *
 * Ramadan and the Aïd follow the Hijri calendar, which moves about 11 days earlier each year.
 * The phone's own calendar (Intl, Umm al-Qura) gives the dates; Tunisia confirms them by moon
 * sighting, so the real day can differ by one: close enough to plan savings.
 */

import { addDays, diffDays } from './dates';
import { round3 } from './money';
import { Expense, GoalMove, SeasonFund, SeasonId } from './models';

const hijri = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', timeZone: 'UTC' });

/** Hijri month and day of a day key. */
export function hijriOf(day: string): { month: number; day: number } {
  const parts = hijri.formatToParts(new Date(day + 'T00:00:00Z'));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { month: get('month'), day: get('day') };
}

/** First day on or after `from` (or on or before, going back) with this Hijri month and day. */
export function findHijri(month: number, day: number, from: string, back = false): string {
  for (let i = 0; i < 400; i++) {
    const d = addDays(from, back ? -i : i);
    const h = hijriOf(d);
    if (h.month === month && h.day === day) return d;
  }
  throw new Error('Hijri date not found');
}

/** Season start, and how many days it lasts (the days that cost more). */
const SEASON_RULE: Record<SeasonId, { length: number }> = {
  ramadan: { length: 30 },
  aid: { length: 7 },
  rentree: { length: 21 },
  ete: { length: 62 },
};

function fixedDate(month: number, day: number, from: string, back: boolean): string {
  const year = Number(from.slice(0, 4));
  const pad = (n: number) => String(n).padStart(2, '0');
  const thisYear = `${year}-${pad(month)}-${pad(day)}`;
  if (!back) return thisYear >= from ? thisYear : `${year + 1}-${pad(month)}-${pad(day)}`;
  return thisYear <= from ? thisYear : `${year - 1}-${pad(month)}-${pad(day)}`;
}

/** The day the season's spending starts, next one on or after `from` (or last one before it). */
export function seasonStart(id: SeasonId, from: string, back = false): string {
  switch (id) {
    case 'ramadan':
      return findHijri(9, 1, from, back);
    // Aïd el-Kebir is 10 Dhu al-Hijja; the sheep is bought in the week before.
    case 'aid':
      return addDays(findHijri(12, 10, addDays(from, 6), back), -6);
    // School opens mid-September in Tunisia; supplies are bought from the 1st.
    case 'rentree':
      return fixedDate(9, 1, from, back);
    case 'ete':
      return fixedDate(7, 1, from, back);
  }
}

export interface SeasonView {
  id: SeasonId;
  on: boolean;
  target: number;
  start: string;
  daysLeft: number;
  saved: number;
  /** what to put aside each month from now to be ready */
  perMonth: number;
  /** the season is happening now */
  now: boolean;
}

/** Months (at least 1) between today and a day, counted the way salaries come: ~30.44 days. */
export function monthsUntil(today: string, day: string): number {
  return Math.max(1, Math.ceil(diffDays(day, today) / 30.44));
}

export function seasonView(fund: SeasonFund, moves: GoalMove[], today: string): SeasonView {
  const rule = SEASON_RULE[fund.id];
  const last = seasonStart(fund.id, today, true);
  const now = diffDays(today, last) < rule.length;
  const start = now ? last : seasonStart(fund.id, addDays(today, 1));
  // Money saved since the previous season ended belongs to this one.
  const prev = now ? seasonStart(fund.id, addDays(last, -1), true) : last;
  const from = addDays(prev, rule.length);
  const saved = round3(moves.filter((m) => m.fundId === `season:${fund.id}` && m.day >= from).reduce((s, m) => s + m.amount, 0));
  const left = Math.max(0, fund.target - saved);
  return {
    id: fund.id,
    on: fund.on,
    target: fund.target,
    start,
    daysLeft: Math.max(0, diffDays(start, today)),
    saved,
    perMonth: now ? 0 : round3(left / monthsUntil(today, start)),
    now,
  };
}

/**
 * What last year's season cost on top of a normal day, from the user's own expenses, rounded up
 * to 10 DT. Null when the expenses don't go back far enough.
 */
export function suggestTarget(id: SeasonId, expenses: Expense[], today: string): number | null {
  if (expenses.length === 0) return null;
  const first = expenses.reduce((m, e) => (e.day < m ? e.day : m), expenses[0].day);
  const start = seasonStart(id, today, true);
  const length = SEASON_RULE[id].length;
  // The last season that is fully over.
  const last = diffDays(today, start) < length ? seasonStart(id, addDays(start, -1), true) : start;
  const end = addDays(last, length);
  if (first > addDays(last, -30)) return null;

  const inSeason = expenses.filter((e) => e.day >= last && e.day < end);
  const yearAgo = addDays(today, -365);
  const outside = expenses.filter((e) => e.day >= yearAgo && e.day < today && (e.day < last || e.day >= end));
  const outsideDays = Math.max(1, diffDays(today, first < yearAgo ? yearAgo : first) - length);
  const normalDaily = outside.reduce((s, e) => s + e.amount, 0) / outsideDays;
  const extra = inSeason.reduce((s, e) => s + e.amount, 0) - normalDaily * length;
  return extra > 0 ? Math.ceil(extra / 10) * 10 : null;
}
