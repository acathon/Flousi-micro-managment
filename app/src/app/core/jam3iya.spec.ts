import { describe, expect, it } from 'vitest';
import { jam3iya } from './jam3iya';

describe('jam3iya', () => {
  it('pays the pot on your turn', () => {
    const r = jam3iya({ perMonth: 200, members: 10, turn: 3, start: '2027-01-25', loanRatePct: 11.23 });
    expect(r.pot).toBe(2000);
    expect(r.payoutDay).toBe('2027-03-25');
    expect(r.paidBefore).toBe(600);
    expect(r.paidAfter).toBe(1400);
    expect(r.monthsEarlier).toBe(7);
    expect(r.interestAvoided).toBeGreaterThan(0);
    expect(r.lastDay).toBe('2027-10-25');
  });

  it('is worth nothing extra on the last turn', () => {
    const r = jam3iya({ perMonth: 200, members: 10, turn: 10, start: '2027-01-25', loanRatePct: 11.23 });
    expect(r.monthsEarlier).toBe(0);
    expect(r.interestAvoided).toBe(0);
  });
});
