/**
 * Coach: plain rules over the user's own numbers. No network, no model, nothing
 * leaves the phone. Pure functions, unit tested; the Coach service only words them.
 */

import { Snapshot } from './budget';
import { addDays, diffDays } from './dates';
import { round3 } from './money';
import { CategoryId, Expense, Plan } from './models';

export type StreakDay = { day: string; state: 'on' | 'miss' | 'none' | 'today' };

export type Insight =
  | { kind: 'projection'; amount: number }
  | { kind: 'overshoot'; amount: number; perDay: number }
  | { kind: 'topCategory'; id: CategoryId; share: number; amount: number }
  | { kind: 'weekTrend'; change: number; thisWeek: number; lastWeek: number }
  | { kind: 'busyDay'; weekday: string; average: number }
  | { kind: 'saveMore'; amount: number }
  | { kind: 'unusual'; id: CategoryId; thisWeek: number; usual: number };

export interface Challenge {
  /** spend at most this today (rounded down to the dinar) */
  cap: number;
  /** what keeping to it adds on payday, compared with today's budget */
  gain: number;
}

export interface CoachReport {
  streak: StreakDay[];
  /** consecutive past days under the plan's daily budget, ending yesterday */
  streakCount: number;
  insights: Insight[];
  challenge: Challenge | null;
}

const sum = (list: Expense[]) => round3(list.reduce((s, e) => s + e.amount, 0));

export function coachReport(plan: Plan, expenses: Expense[], today: string, snap: Snapshot): CoachReport {
  const cycle = expenses.filter((e) => e.day >= plan.cycleStart && e.day < plan.nextPayday && e.day <= today);
  const perDay = new Map<string, number>();
  for (const e of cycle) perDay.set(e.day, round3((perDay.get(e.day) ?? 0) + e.amount));

  // Streak: the last 7 days, and how many in a row (up to yesterday) stayed under the base budget.
  const streak: StreakDay[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    if (i === 0) streak.push({ day, state: 'today' });
    else if (day < plan.cycleStart) streak.push({ day, state: 'none' });
    else streak.push({ day, state: (perDay.get(day) ?? 0) <= snap.baseDaily ? 'on' : 'miss' });
  }
  let streakCount = 0;
  for (let day = addDays(today, -1); day >= plan.cycleStart; day = addDays(day, -1)) {
    if ((perDay.get(day) ?? 0) > snap.baseDaily) break;
    streakCount++;
  }

  const insights: Insight[] = [];

  if (snap.projection >= 0) insights.push({ kind: 'projection', amount: snap.projection });
  else insights.push({ kind: 'overshoot', amount: -snap.projection, perDay: round3(-snap.projection / Math.max(1, snap.daysLeft)) });

  const top = snap.byCategory[0];
  if (top && snap.spentCycle > 0 && top.share >= 0.3) {
    insights.push({ kind: 'topCategory', id: top.id, share: Math.round(top.share * 100), amount: top.amount });
  }

  const thisWeek = sum(cycle.filter((e) => e.day > addDays(today, -7)));
  const lastWeek = sum(cycle.filter((e) => e.day > addDays(today, -14) && e.day <= addDays(today, -7)));
  if (lastWeek > 0 && diffDays(today, plan.cycleStart) >= 13) {
    insights.push({ kind: 'weekTrend', change: Math.round(((thisWeek - lastWeek) / lastWeek) * 100), thisWeek, lastWeek });
  }

  // Busiest weekday, once there are at least two of each to compare.
  const byWeekday = new Map<number, number[]>();
  for (let day = plan.cycleStart; day < today; day = addDays(day, 1)) {
    const wd = new Date(day + 'T00:00:00Z').getUTCDay();
    byWeekday.set(wd, [...(byWeekday.get(wd) ?? []), perDay.get(day) ?? 0]);
  }
  const averages = [...byWeekday.entries()].filter(([, v]) => v.length >= 2).map(([wd, v]) => ({ wd, avg: v.reduce((a, b) => a + b, 0) / v.length }));
  if (averages.length >= 7) {
    const best = averages.reduce((a, b) => (b.avg > a.avg ? b : a));
    if (best.avg > snap.baseDaily * 1.2) {
      const sample = [...Array(7).keys()].map((k) => addDays(today, -k)).find((d) => new Date(d + 'T00:00:00Z').getUTCDay() === best.wd)!;
      insights.push({ kind: 'busyDay', weekday: sample, average: round3(best.avg) });
    }
  }

  const odd = unusualCategory(expenses, today);
  if (odd) insights.push({ kind: 'unusual', ...odd });

  if (snap.projection > 20) insights.push({ kind: 'saveMore', amount: Math.floor(snap.projection / 2 / 5) * 5 });

  // Today's challenge: 15 % under today's budget, if there is still room today.
  let challenge: Challenge | null = null;
  const cap = Math.floor(snap.dailyBudget * 0.85);
  if (cap > 0 && snap.spentToday < cap) challenge = { cap, gain: round3(snap.dailyBudget - cap) };

  return { streak, streakCount, insights, challenge };
}

/**
 * A category that is far above its usual week: this week's total (the last 7 days) compared with
 * the weeks before it (up to 8). Flags it when it is at least 1.5 standard deviations above the
 * mean (z-score), at least 10 DT above it, and there are 4 or more weeks to compare.
 */
export function unusualCategory(expenses: Expense[], today: string): { id: CategoryId; thisWeek: number; usual: number } | null {
  const weekOf = (day: string) => Math.floor(diffDays(today, day) / 7); // 0 = the last 7 days
  const first = expenses.reduce<string | null>((m, e) => (!m || e.day < m ? e.day : m), null);
  if (!first) return null;
  const weeks = Math.min(8, weekOf(first));
  if (weeks < 4) return null;
  let best: { id: CategoryId; thisWeek: number; usual: number; z: number } | null = null;
  for (const id of ['groceries', 'cafe', 'shopping', 'transport', 'health', 'other'] as CategoryId[]) {
    const totals = new Array(weeks + 1).fill(0);
    for (const e of expenses) {
      if (e.category !== id || e.day > today) continue;
      const w = weekOf(e.day);
      if (w <= weeks) totals[w] += e.amount;
    }
    const past = totals.slice(1);
    const mean = past.reduce((a, b) => a + b, 0) / past.length;
    const sd = Math.sqrt(past.reduce((a, b) => a + (b - mean) ** 2, 0) / past.length);
    const now = totals[0];
    if (sd <= 0 || now - mean < 10) continue;
    const z = (now - mean) / sd;
    if (z >= 1.5 && (!best || z > best.z)) best = { id, thisWeek: round3(now), usual: round3(mean), z };
  }
  return best && { id: best.id, thisWeek: best.thisWeek, usual: best.usual };
}
