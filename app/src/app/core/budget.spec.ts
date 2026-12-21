import { addDays } from './dates';
import { computeSnapshot, defaultNextPayday, rollover, startNewSalary, totalSaved } from './budget';
import { AppData, EMPTY_DATA, Expense, Plan } from './models';

const plan: Plan = {
  salary: 2400,
  savingsRate: 0.1,
  bills: [
    { id: 'rent', label: 'Loyer', amount: 650 },
    { id: 'steg', label: 'STEG', amount: 85 },
    { id: 'sonede', label: 'SONEDE', amount: 25 },
    { id: 'net', label: 'Internet', amount: 45 },
    { id: 'bus', label: 'Transport', amount: 60 },
  ],
  cycleStart: '2026-11-25',
  nextPayday: '2026-12-25',
};

// 25 Nov to 14 Dec: 870 DT in 20 days, then two expenses today (15 Dec)
const daily = [38, 52, 31, 47, 64, 29, 40, 45, 36, 58, 33, 41, 82, 30, 39, 44, 37, 49, 35, 40];
const expenses: Expense[] = [
  ...daily.map((amount, i) => ({
    id: `d${i}`,
    amount,
    category: (i % 3 === 0 ? 'cafe' : 'groceries') as Expense['category'],
    day: addDays('2026-11-25', i),
    time: '12:00',
    source: 'manual' as const,
  })),
  { id: 't1', amount: 18.45, category: 'groceries', day: '2026-12-15', time: '12:15', store: 'Aziza', source: 'receipt' },
  { id: 't2', amount: 2.8, category: 'cafe', day: '2026-12-15', time: '08:40', source: 'manual' },
  // last month: must not count
  { id: 'old', amount: 500, category: 'shopping', day: '2026-11-20', time: '10:00', source: 'manual' },
];

describe('computeSnapshot', () => {
  const snap = computeSnapshot(plan, expenses, '2026-12-15');

  it('sets savings and bills aside before anything else', () => {
    expect(snap.savings).toBe(240);
    expect(snap.billsTotal).toBe(865);
    expect(snap.flexible).toBe(1295);
    expect(snap.daysTotal).toBe(30);
  });

  it("spreads what is left over the remaining days, today included", () => {
    expect(snap.daysLeft).toBe(10);
    expect(snap.spentBeforeToday).toBe(870);
    expect(snap.dailyBudget).toBe(42.5);
    expect(snap.spentToday).toBe(21.25);
    expect(snap.leftToday).toBe(21.25);
    expect(snap.leftCycle).toBe(403.75);
    expect(snap.status).toBe('ok');
  });

  it('gives the last 7 days and how many stayed under the plan', () => {
    expect(snap.last7.map((d) => d.amount)).toEqual([39, 44, 37, 49, 35, 40, 21.25]);
    expect(snap.last7[6].isToday).toBe(true);
    expect(snap.last7.filter((d) => d.over).map((d) => d.amount)).toEqual([44, 49]);
    expect(snap.daysUnder).toBe(4);
    expect(snap.daysCounted).toBe(6);
  });

  it('projects the money left on payday at the current pace', () => {
    // 870 in 20 days = 43.5/day; 1295 - 870 - 43.5 (today) - 9 × 43.5
    expect(snap.projection).toBeCloseTo(-10, 3);
  });

  it('splits the salary into savings, bills, spent and left', () => {
    expect(snap.split).toEqual({ savings: 240, bills: 865, spent: 891.25, left: 403.75 });
  });

  it('sorts categories by amount', () => {
    expect(snap.byCategory[0].id).toBe('groceries');
    const total = snap.byCategory.reduce((s, c) => s + c.share, 0);
    expect(total).toBeCloseTo(1, 6);
  });

  it('is careful when today goes over, and over when the month does', () => {
    const big: Expense = { id: 'b', amount: 60, category: 'shopping', day: '2026-12-15', time: '18:00', source: 'manual' };
    expect(computeSnapshot(plan, [...expenses, big], '2026-12-15').status).toBe('careful');
    const huge: Expense = { ...big, amount: 500 };
    const over = computeSnapshot(plan, [...expenses, huge], '2026-12-15');
    expect(over.status).toBe('over');
    expect(over.dailyBudget).toBe(42.5);
    expect(over.split.left).toBe(0);
  });

  it('works on the first day with no expenses', () => {
    const first = computeSnapshot(plan, [], '2026-11-25');
    expect(first.dailyBudget).toBeCloseTo(43.167, 3);
    expect(first.projection).toBeCloseTo(0, 2);
    expect(first.last7.filter((d) => d.outside)).toHaveLength(6);
    expect(first.daysCounted).toBe(0);
  });
});

describe('money put aside for goals', () => {
  const moves = [
    { id: 'm1', fundId: 'xbox', amount: 30, day: '2026-12-10', source: 'manual' as const, fromBudget: true },
    { id: 'm2', fundId: 'xbox', amount: 5, day: '2026-12-15', source: 'challenge' as const, fromBudget: true },
    { id: 'm3', fundId: 'xbox', amount: 100, day: '2026-12-12', source: 'manual' as const, fromBudget: false },
  ];
  const snap = computeSnapshot(plan, expenses, '2026-12-15', moves);

  it('takes it from the budget only when it came from the budget', () => {
    expect(snap.putAside).toBe(35);
    expect(snap.dailyBudget).toBe(39.5);
    expect(snap.leftToday).toBe(13.25);
    expect(snap.split.savings).toBe(275);
  });
});

describe('rollover', () => {
  const data: AppData = { ...EMPTY_DATA, plan, expenses };

  it('does nothing before payday', () => {
    expect(rollover(data, '2026-12-24')).toBe(data);
  });

  it('closes the month on payday and starts the next one', () => {
    const next = rollover(data, '2026-12-25');
    expect(next.plan?.cycleStart).toBe('2026-12-25');
    expect(next.plan?.nextPayday).toBe('2027-01-25');
    expect(next.history).toEqual([
      { start: '2026-11-25', end: '2026-12-25', salary: 2400, saved: 240, spent: 891.25, leftover: 403.75 },
    ]);
    expect(totalSaved(next)).toBe(480);
  });

  it('catches up when the app was not opened for two months', () => {
    const next = rollover(data, '2027-02-03');
    expect(next.history).toHaveLength(2);
    expect(next.plan?.nextPayday).toBe('2027-02-25');
  });
});

describe('startNewSalary', () => {
  const data: AppData = { ...EMPTY_DATA, plan, expenses };

  it('closes the current month the day before and counts again from the new salary', () => {
    const next = startNewSalary(data, { salary: 2600, start: '2026-12-15', nextPayday: '2027-01-25' });
    expect(next.plan).toEqual({ ...plan, salary: 2600, cycleStart: '2026-12-15', nextPayday: '2027-01-25' });
    // 25 Nov to 14 Dec: 870 spent of 1295; today's 21.25 now belongs to the new month
    expect(next.history).toEqual([
      { start: '2026-11-25', end: '2026-12-15', salary: 2400, saved: 240, spent: 870, leftover: 425 },
    ]);
    const snap = computeSnapshot(next.plan!, next.expenses, '2026-12-15');
    expect(snap.flexible).toBe(1475);
    expect(snap.daysTotal).toBe(41);
    expect(snap.spentCycle).toBe(21.25);
    expect(snap.dailyBudget).toBeCloseTo(35.976, 3);
    expect(totalSaved(next)).toBe(500);
  });

  it('only changes the amounts when the new salary starts on the same day', () => {
    const next = startNewSalary(data, { salary: 2500, start: '2026-11-25', nextPayday: '2026-12-26' });
    expect(next.history).toEqual([]);
    expect(next.plan?.salary).toBe(2500);
    expect(next.plan?.cycleStart).toBe('2026-11-25');
    expect(next.plan?.nextPayday).toBe('2026-12-26');
  });

  it('refuses a start before the current month or a payday not after the start', () => {
    expect(startNewSalary(data, { salary: 2600, start: '2026-11-20', nextPayday: '2026-12-20' })).toBe(data);
    expect(startNewSalary(data, { salary: 2600, start: '2026-12-15', nextPayday: '2026-12-15' })).toBe(data);
    expect(startNewSalary(data, { salary: 0, start: '2026-12-15', nextPayday: '2027-01-15' })).toBe(data);
  });

  it('rolls over normally afterwards', () => {
    const next = startNewSalary(data, { salary: 2600, start: '2026-12-15', nextPayday: '2027-01-25' });
    const later = rollover(next, '2027-01-25');
    expect(later.history).toHaveLength(2);
    expect(later.history[1]).toMatchObject({ start: '2026-12-15', end: '2027-01-25', salary: 2600 });
    expect(later.plan?.nextPayday).toBe('2027-02-25');
  });
});

describe('defaultNextPayday', () => {
  it('keeps the usual salary day when paid a few days early', () => {
    expect(defaultNextPayday('2026-12-21', '2026-12-25', '2026-12-22', '2027-02-04')).toBe('2027-01-25');
  });

  it('uses the coming payday when the new salary is far from it', () => {
    expect(defaultNextPayday('2026-12-10', '2026-12-25', '2026-12-11', '2027-01-24')).toBe('2026-12-25');
  });
});
