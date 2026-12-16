/**
 * Goals: reach a price (a car, an Xbox) as early as possible from the user's own numbers.
 * Pure functions, unit tested.
 *
 * Every salary day, the money set aside is shared out:
 *   1. funds with a date (season funds, goals with a deadline) first, earliest date first,
 *      each getting what is left to save divided by the months left;
 *   2. what remains goes to the goals without a date, one after the other in the user's order.
 * Finishing goals one at a time gets the first one soonest without delaying the total.
 * A month-by-month simulation of this gives each goal's date.
 */

import { addMonths, diffDays } from './dates';
import { round3 } from './money';
import { CategoryId, Expense, GoalMove } from './models';
import { monthsUntil } from './seasons';

export interface Fund {
  id: string;
  target: number;
  saved: number;
  /** YYYY-MM-DD, or none for "as soon as possible" */
  deadline?: string;
}

export interface FundPlan {
  id: string;
  remaining: number;
  /** what this fund gets on the next salary day */
  nextShare: number;
  /** month it is complete, YYYY-MM-DD; null if not within 10 years */
  eta: string | null;
  /** will miss its deadline at this pace */
  late: boolean;
}

export function savedFor(fundId: string, moves: GoalMove[]): number {
  return round3(moves.filter((m) => m.fundId === fundId).reduce((s, m) => s + m.amount, 0));
}

/**
 * Share `perMonth` out among the funds, starting on `firstPayday`, month after month,
 * until all are complete (or 120 months).
 */
export function planFunds(funds: Fund[], perMonth: number, firstPayday: string): FundPlan[] {
  const left = new Map(funds.map((f) => [f.id, Math.max(0, round3(f.target - f.saved))]));
  const eta = new Map<string, string | null>(funds.map((f) => [f.id, (left.get(f.id) ?? 0) <= 0 ? firstPayday : null]));
  const firstShare = new Map<string, number>();
  const dated = funds.filter((f) => f.deadline).sort((a, b) => a.deadline!.localeCompare(b.deadline!));
  const open = funds.filter((f) => !f.deadline);

  for (let m = 0; m < 120 && [...left.values()].some((v) => v > 0); m++) {
    const payday = addMonths(firstPayday, m);
    let cash = perMonth;
    const give = (id: string, want: number) => {
      const amount = round3(Math.max(0, Math.min(want, cash, left.get(id) ?? 0)));
      if (amount <= 0) return;
      cash = round3(cash - amount);
      left.set(id, round3((left.get(id) ?? 0) - amount));
      if (m === 0) firstShare.set(id, round3((firstShare.get(id) ?? 0) + amount));
      if ((left.get(id) ?? 0) <= 0 && !eta.get(id)) eta.set(id, payday);
    };
    for (const f of dated) {
      const rest = left.get(f.id) ?? 0;
      const months = payday < f.deadline! ? monthsUntil(payday, f.deadline!) : 1;
      give(f.id, rest / months);
    }
    for (const f of open) give(f.id, cash);
    // Funds with a date can take what is left once their own share is paid: finishing early is fine.
    for (const f of dated) give(f.id, cash);
  }

  return funds.map((f) => {
    const date = eta.get(f.id) ?? null;
    return {
      id: f.id,
      remaining: Math.max(0, round3(f.target - f.saved)),
      nextShare: firstShare.get(f.id) ?? 0,
      eta: date,
      late: !!f.deadline && (date === null || date > f.deadline),
    };
  });
}

/** What can be cut first, and how much of it, without touching groceries or health. */
const CUTTABLE: { id: CategoryId; share: number }[] = [
  { id: 'cafe', share: 0.3 },
  { id: 'shopping', share: 0.3 },
  { id: 'other', share: 0.2 },
  { id: 'transport', share: 0.1 },
];

export interface Cut {
  category: CategoryId;
  /** usual spending per month in this category */
  usual: number;
  /** suggested saving per month, whole dinars */
  perMonth: number;
}

/**
 * Where to find more money per month, biggest gain first (greedy): a fixed share of each
 * cuttable category's usual monthly spending, from the last 90 days of expenses.
 * Stops once `needed` is covered (or gives all cuts when needed is Infinity).
 */
export function suggestCuts(expenses: Expense[], today: string, needed = Infinity): Cut[] {
  const recent = expenses.filter((e) => e.day <= today && diffDays(today, e.day) < 90);
  if (recent.length === 0) return [];
  const first = recent.reduce((m, e) => (e.day < m ? e.day : m), recent[0].day);
  const days = Math.max(14, diffDays(today, first) + 1);
  const cuts = CUTTABLE.map(({ id, share }) => {
    const usual = (recent.filter((e) => e.category === id).reduce((s, e) => s + e.amount, 0) / days) * 30.44;
    return { category: id, usual: round3(usual), perMonth: Math.floor(usual * share) };
  })
    .filter((c) => c.perMonth >= 5)
    .sort((a, b) => b.perMonth - a.perMonth);
  const chosen: Cut[] = [];
  let sum = 0;
  for (const c of cuts) {
    if (sum >= needed) break;
    chosen.push(c);
    sum += c.perMonth;
  }
  return chosen;
}

/** Round an expense up to the next dinar; the difference goes to a goal. */
export function roundUpOf(amount: number): number {
  return round3(Math.ceil(amount - 1e-9) - amount);
}

/** Lower case, no accents, single spaces: for matching deal names. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Cheapest deal whose name (and brand) holds every word of `watch`. */
export function cheapestMatch<T extends { name: string; brand?: string | null; price: number }>(watch: string, deals: T[]): T | null {
  const words = normalize(watch).split(' ').filter((w) => w.length >= 2);
  if (words.length === 0) return null;
  const hits = deals.filter((d) => {
    const text = normalize(`${d.name} ${d.brand ?? ''}`);
    return d.price > 0 && words.every((w) => text.includes(w));
  });
  return hits.reduce<T | null>((best, d) => (!best || d.price < best.price ? d : best), null);
}
