import { describe, expect, it } from 'vitest';
import { hijriOf, seasonStart, seasonView } from './seasons';

describe('seasons', () => {
  it('reads Hijri dates from the Umm al-Qura calendar', () => {
    expect(hijriOf('2026-02-18')).toEqual({ month: 9, day: 1 });
    expect(hijriOf('2026-05-27')).toEqual({ month: 12, day: 10 });
  });

  it('finds the next Ramadan and Eid', () => {
    expect(seasonStart('ramadan', '2026-12-16')).toBe('2027-02-08');
    const aid = seasonStart('aid', '2026-12-16');
    expect(aid > '2027-05-01' && aid < '2027-05-20').toBe(true);
  });

  it('gives fixed dates for back to school and summer', () => {
    expect(seasonStart('rentree', '2026-12-16')).toBe('2027-09-01');
    expect(seasonStart('ete', '2026-12-16')).toBe('2027-07-01');
  });

  it('shares the rest over the months left', () => {
    const v = seasonView({ id: 'ramadan', on: true, target: 600 }, [], '2026-12-16');
    expect(v.now).toBe(false);
    expect(v.saved).toBe(0);
    expect(v.perMonth).toBeGreaterThan(0);
    expect(v.perMonth * 2).toBeGreaterThanOrEqual(600);
  });
});
