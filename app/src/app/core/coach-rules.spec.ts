import { computeSnapshot } from './budget';
import { coachReport, unusualCategory } from './coach-rules';
import { addDays } from './dates';
import { Expense, Plan } from './models';

const plan: Plan = {
  salary: 2400,
  savingsRate: 0.1,
  bills: [{ id: 'rent', label: 'Loyer', amount: 805 }],
  cycleStart: '2026-11-25',
  nextPayday: '2026-12-25',
};
// flexible 1355 over 30 days: base daily ≈ 45.17
const amounts = [38, 52, 31, 47, 64, 29, 40, 45, 36, 58, 33, 41, 82, 30, 39, 44, 37, 49, 35, 40];
const expenses: Expense[] = amounts.map((amount, i) => ({
  id: `d${i}`,
  amount,
  category: i % 2 === 0 ? 'cafe' : 'groceries',
  day: addDays('2026-11-25', i),
  time: '12:00',
  source: 'manual',
}));
const today = '2026-12-15';

describe('coachReport', () => {
  const snap = computeSnapshot(plan, expenses, today);
  const report = coachReport(plan, expenses, today, snap);

  it('draws seven streak days ending today', () => {
    expect(report.streak.length).toBe(7);
    expect(report.streak[6].state).toBe('today');
    expect(report.streak[5]).toEqual({ day: '2026-12-14', state: 'on' });
    expect(report.streak[3]).toEqual({ day: '2026-12-12', state: 'miss' });
  });

  it('counts the days in a row under budget up to yesterday', () => {
    // 12 Dec: 49 DT, over the 45.17 base, so the run is 13 and 14 Dec
    expect(report.streakCount).toBe(2);
  });

  it('leads with the payday projection', () => {
    expect(report.insights[0].kind).toBe(snap.projection >= 0 ? 'projection' : 'overshoot');
  });

  it('names the biggest category when it takes a large share', () => {
    const top = report.insights.find((i) => i.kind === 'topCategory');
    expect(top).toBeDefined();
  });

  it('offers a challenge below today’s budget', () => {
    expect(report.challenge).not.toBeNull();
    expect(report.challenge!.cap).toBeLessThan(snap.dailyBudget);
    expect(report.challenge!.gain).toBeGreaterThan(0);
  });

  it('turns into an overshoot warning when the pace is too high', () => {
    const heavy: Expense[] = [...expenses, { id: 'x', amount: 900, category: 'shopping', day: '2026-12-14', time: '10:00', source: 'manual' }];
    const s = computeSnapshot(plan, heavy, today);
    const r = coachReport(plan, heavy, today, s);
    expect(r.insights[0].kind).toBe('overshoot');
    expect(r.streakCount).toBe(0);
  });
});

describe('unusualCategory', () => {
  const day = '2026-12-16';
  const usual: Expense[] = Array.from({ length: 8 }, (_, w) => ({
    id: `w${w}`,
    amount: 20 + (w % 2) * 4,
    category: 'shopping' as const,
    day: addDays(day, -7 * (w + 1)),
    time: '18:00',
    source: 'manual' as const,
  }));

  it('spots a week far above the usual', () => {
    const spike: Expense = { id: 's', amount: 90, category: 'shopping', day, time: '18:00', source: 'manual' };
    const x = unusualCategory([...usual, spike], day);
    expect(x?.id).toBe('shopping');
    expect(x?.thisWeek).toBe(90);
  });

  it('stays quiet on a normal week', () => {
    const normal: Expense = { id: 'n', amount: 22, category: 'shopping', day, time: '18:00', source: 'manual' };
    expect(unusualCategory([...usual, normal], day)).toBeNull();
  });
});
