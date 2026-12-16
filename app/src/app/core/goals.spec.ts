import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { cheapestMatch, planFunds, roundUpOf, suggestCuts } from './goals';
import { Expense } from './models';

describe('planFunds', () => {
  it('gives an open goal the whole saving and finds its month', () => {
    const [p] = planFunds([{ id: 'xbox', target: 1500, saved: 300 }], 400, '2026-12-25');
    expect(p.remaining).toBe(1200);
    expect(p.nextShare).toBe(400);
    expect(p.eta).toBe('2027-02-25');
    expect(p.late).toBe(false);
  });

  it('pays the dated fund its share first, the rest to the open goal', () => {
    const plans = planFunds(
      [
        { id: 'xbox', target: 1500, saved: 0 },
        { id: 'season:aid', target: 300, saved: 0, deadline: '2027-03-20' },
      ],
      300,
      '2026-12-25',
    );
    const aid = plans.find((p) => p.id === 'season:aid')!;
    const xbox = plans.find((p) => p.id === 'xbox')!;
    expect(aid.nextShare).toBeGreaterThan(0);
    expect(aid.nextShare + xbox.nextShare).toBe(300);
    expect(aid.late).toBe(false);
  });

  it('flags a goal that cannot be ready by its date', () => {
    const [p] = planFunds([{ id: 'car', target: 10000, saved: 0, deadline: '2027-03-01' }], 500, '2026-12-25');
    expect(p.late).toBe(true);
  });

  it('gives no date when nothing is saved', () => {
    const [p] = planFunds([{ id: 'car', target: 10000, saved: 0 }], 0, '2026-12-25');
    expect(p.eta).toBeNull();
  });
});

describe('suggestCuts', () => {
  const today = '2026-12-16';
  const expenses: Expense[] = Array.from({ length: 60 }, (_, i) => ({
    id: `e${i}`,
    amount: i % 3 === 0 ? 12 : 40,
    category: i % 3 === 0 ? 'cafe' : 'groceries',
    day: addDays(today, -i),
    time: '10:00',
    source: 'manual',
  }));

  it('never cuts groceries and keeps whole dinars', () => {
    const cuts = suggestCuts(expenses, today);
    expect(cuts.map((c) => c.category)).toEqual(['cafe']);
    expect(Number.isInteger(cuts[0].perMonth)).toBe(true);
    expect(cuts[0].perMonth).toBeGreaterThanOrEqual(5);
  });

  it('gives nothing without expenses', () => {
    expect(suggestCuts([], today)).toEqual([]);
  });
});

describe('roundUpOf', () => {
  it('rounds up to the next dinar', () => {
    expect(roundUpOf(12.35)).toBe(0.65);
    expect(roundUpOf(7)).toBe(0);
  });
});

describe('cheapestMatch', () => {
  const deals = [
    { name: 'Console Xbox Series X 1To', brand: 'Microsoft', price: 1899 },
    { name: 'Manette XBOX Series', brand: null, price: 249 },
    { name: 'Console Xbox Series X', brand: null, price: 1749 },
    { name: 'PlayStation 5', brand: 'Sony', price: 1999 },
  ];

  it('finds the cheapest deal holding every word', () => {
    expect(cheapestMatch('console xbox', deals)?.price).toBe(1749);
  });

  it('ignores case and accents', () => {
    expect(cheapestMatch('MANETTE xbox', deals)?.price).toBe(249);
  });

  it('returns null when nothing matches', () => {
    expect(cheapestMatch('nintendo', deals)).toBeNull();
  });
});
