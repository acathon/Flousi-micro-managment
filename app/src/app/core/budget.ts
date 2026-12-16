/**
 * The budget engine: pure functions, no Angular, fully unit tested.
 *
 * The plan: on salary day, savings are set aside first and fixed bills are
 * reserved. What remains ("flexible") is spread over the days until the next
 * salary. Each morning, today's budget = what is left of the flexible money
 * divided by the days left (today included), so money not spent yesterday
 * rolls over, and overspending is spread over the coming days.
 */

import { addDays, addMonths, diffDays } from './dates';
import { round3 } from './money';
import { AppData, CategoryId, CATEGORIES, Expense, GoalMove, Plan } from './models';

export type Status = 'ok' | 'careful' | 'over';

export interface DayBar {
  day: string;
  amount: number;
  isToday: boolean;
  /** above the plan's base daily budget */
  over: boolean;
  /** before the salary month started: nothing to show */
  outside: boolean;
}

export interface CategoryShare {
  id: CategoryId;
  amount: number;
  share: number;
}

export interface Snapshot {
  savings: number;
  billsTotal: number;
  flexible: number;
  daysTotal: number;
  /** days left until payday, today included (at least 1) */
  daysLeft: number;
  spentCycle: number;
  spentToday: number;
  spentBeforeToday: number;
  /** money moved from this month's budget to goals (round-ups, won challenges) */
  putAside: number;
  /** flexible / daysTotal: the plan's even daily budget */
  baseDaily: number;
  /** today's budget, with rollover */
  dailyBudget: number;
  leftToday: number;
  leftCycle: number;
  status: Status;
  /** money expected to be left on payday at the current pace (can be negative) */
  projection: number;
  last7: DayBar[];
  daysUnder: number;
  daysCounted: number;
  byCategory: CategoryShare[];
  split: { savings: number; bills: number; spent: number; left: number };
}

export function savingsOf(plan: Plan): number {
  return round3(plan.salary * plan.savingsRate);
}

export function billsOf(plan: Plan): number {
  return round3(plan.bills.reduce((sum, b) => sum + b.amount, 0));
}

export function flexibleOf(plan: Plan): number {
  return Math.max(0, round3(plan.salary - savingsOf(plan) - billsOf(plan)));
}

export function inCycle(plan: Plan, e: Expense): boolean {
  return e.day >= plan.cycleStart && e.day < plan.nextPayday;
}

export function computeSnapshot(plan: Plan, expenses: Expense[], today: string, moves: GoalMove[] = []): Snapshot {
  const savings = savingsOf(plan);
  const billsTotal = billsOf(plan);
  const flexible = flexibleOf(plan);
  const daysTotal = Math.max(1, diffDays(plan.nextPayday, plan.cycleStart));
  const daysLeft = Math.max(1, diffDays(plan.nextPayday, today));
  const elapsed = Math.min(daysTotal - 1, Math.max(0, diffDays(today, plan.cycleStart)));

  const cycle = expenses.filter((e) => inCycle(plan, e));
  const sum = (list: Expense[]) => round3(list.reduce((s, e) => s + e.amount, 0));
  const spentCycle = sum(cycle);
  const spentToday = sum(cycle.filter((e) => e.day === today));
  const spentBeforeToday = sum(cycle.filter((e) => e.day < today));

  // Money put aside from the budget counts like spending for the budget, not in the charts.
  const budgetMoves = moves.filter((m) => m.fromBudget && m.day >= plan.cycleStart && m.day < plan.nextPayday);
  const movedSum = (list: GoalMove[]) => round3(list.reduce((s, m) => s + m.amount, 0));
  const putAside = movedSum(budgetMoves);
  const movedToday = movedSum(budgetMoves.filter((m) => m.day === today));
  const movedBefore = movedSum(budgetMoves.filter((m) => m.day < today));

  const baseDaily = round3(flexible / daysTotal);
  const dailyBudget = Math.max(0, round3((flexible - spentBeforeToday - movedBefore) / daysLeft));
  const leftToday = round3(dailyBudget - spentToday - movedToday);
  const leftCycle = round3(flexible - spentCycle - putAside);

  const status: Status = leftCycle < 0 ? 'over' : leftToday < 0 ? 'careful' : 'ok';

  const pace = elapsed > 0 ? spentBeforeToday / elapsed : flexible / daysTotal;
  const todayExpected = Math.max(spentToday, pace);
  const projection = round3(flexible - putAside - spentBeforeToday - todayExpected - pace * (daysLeft - 1));

  const perDay = new Map<string, number>();
  for (const e of cycle) perDay.set(e.day, round3((perDay.get(e.day) ?? 0) + e.amount));

  const last7: DayBar[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = addDays(today, -i);
    const amount = perDay.get(day) ?? 0;
    const outside = day < plan.cycleStart;
    last7.push({ day, amount, isToday: i === 0, over: !outside && i > 0 && amount > baseDaily, outside });
  }
  const past = last7.filter((d) => !d.isToday && !d.outside);
  const daysCounted = past.length;
  const daysUnder = past.filter((d) => !d.over).length;

  const byCategory: CategoryShare[] = CATEGORIES.map((id) => {
    const amount = sum(cycle.filter((e) => e.category === id));
    return { id, amount, share: spentCycle > 0 ? amount / spentCycle : 0 };
  })
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return {
    savings,
    billsTotal,
    flexible,
    daysTotal,
    daysLeft,
    spentCycle,
    spentToday,
    spentBeforeToday,
    putAside,
    baseDaily,
    dailyBudget,
    leftToday,
    leftCycle,
    status,
    projection,
    last7,
    daysUnder,
    daysCounted,
    byCategory,
    split: { savings: round3(savings + putAside), bills: billsTotal, spent: spentCycle, left: Math.max(0, leftCycle) },
  };
}

/**
 * On or after payday, close the finished salary month(s) into history and
 * start the next one with the same plan. Expenses older than 13 months are dropped.
 */
export function rollover(data: AppData, today: string): AppData {
  if (!data.plan || today < data.plan.nextPayday) return data;
  let plan = data.plan;
  const history = [...data.history];
  while (today >= plan.nextPayday) {
    const snap = computeSnapshot(plan, data.expenses, addDays(plan.nextPayday, -1));
    history.push({
      start: plan.cycleStart,
      end: plan.nextPayday,
      salary: plan.salary,
      saved: snap.savings,
      spent: snap.spentCycle,
      leftover: snap.leftCycle,
    });
    plan = { ...plan, cycleStart: plan.nextPayday, nextPayday: addMonths(plan.nextPayday, 1) };
  }
  const keepFrom = addMonths(today, -13);
  return {
    ...data,
    plan,
    history: history.slice(-24),
    expenses: data.expenses.filter((e) => e.day >= keepFrom),
  };
}

/** Total set aside over all closed months plus this one. */
export function totalSaved(data: AppData): number {
  const past = data.history.reduce((s, c) => s + c.saved, 0);
  return round3(past + (data.plan ? savingsOf(data.plan) : 0));
}
