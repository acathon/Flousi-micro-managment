import { addMonths, diffDays, isValidDayKey } from './dates';
import { formatDinars, formatMoney, parseAmount } from './money';

describe('money', () => {
  it('writes dinars the Tunisian way', () => {
    expect(formatMoney(21.25, 'fr')).toBe('21,250');
    expect(formatMoney(21.25, 'en')).toBe('21.250');
    expect(formatMoney(1295, 'fr', 0)).toBe('1 295');
    expect(formatMoney(-18.45, 'ar')).toBe('−18,450');
  });

  it('rounds whole dinars down', () => {
    expect(formatDinars(42.9, 'fr')).toBe('42');
    expect(formatDinars(-3.2, 'fr')).toBe('−3');
  });

  it('reads typed amounts', () => {
    expect(parseAmount('18,450')).toBe(18.45);
    expect(parseAmount(' 1 295 ')).toBe(1295);
    expect(parseAmount('2.8')).toBe(2.8);
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('12,3456')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
  });
});

describe('dates', () => {
  it('adds months and keeps month ends', () => {
    expect(addMonths('2026-12-25', 1)).toBe('2027-01-25');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
  });

  it('counts days across a change of year', () => {
    expect(diffDays('2027-01-02', '2026-12-30')).toBe(3);
  });

  it('checks day keys', () => {
    expect(isValidDayKey('2026-02-30')).toBe(false);
    expect(isValidDayKey('2026-12-15')).toBe(true);
  });
});
