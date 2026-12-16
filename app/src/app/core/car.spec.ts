import { describe, expect, it } from 'vitest';
import { carCost, CarInput, monthlyPayment, monthsToSave } from './car';
import { vignette } from './tunisia-rules';

const base: CarInput = {
  price: 40000,
  used: false,
  populaire: false,
  cv: 5,
  fuel: 'essence',
  litresPer100: 6,
  kmPerYear: 15000,
  insurancePerYear: 600,
  otherPerYear: 400,
  years: 5,
  credit: true,
  down: 16000,
  ratePct: 11.23,
  months: 60,
  salary: 2400,
  couple: false,
  today: '2026-12-16',
};

describe('car', () => {
  it('computes a French-amortisation monthly payment', () => {
    expect(monthlyPayment(12000, 0, 12)).toBe(1000);
    // 24 000 DT at 11.23 % over 60 months
    const m = monthlyPayment(24000, 11.23, 60);
    expect(m).toBeGreaterThan(520);
    expect(m).toBeLessThan(530);
  });

  it('reads the 2026 vignette table', () => {
    expect(vignette(4, 'essence')).toBe(65);
    expect(vignette(5, 'diesel')).toBe(280);
    expect(vignette(16, 'essence')).toBe(2100);
  });

  it('adds fuel, vignette and interest to the price', () => {
    const r = carCost(base);
    expect(r.loan).toBe(24000);
    expect(r.fuelPerYear).toBeCloseTo(900 * 2.525, 3);
    expect(r.totalCost).toBeGreaterThan(base.price + r.interest);
    expect(r.minDown).toBe(16000);
  });

  it('checks the rate, the 40 % ratio, the down payment and the length', () => {
    const ok = carCost(base).checks;
    expect(ok.every((c) => c.ok)).toBe(true);
    const bad = carCost({ ...base, ratePct: 14, down: 5000, months: 96, salary: 1200 }).checks;
    expect(bad.map((c) => c.kind)).toEqual(['rate', 'ratio', 'share', 'months']);
    expect(bad.every((c) => !c.ok)).toBe(true);
  });

  it('checks the voiture populaire rules', () => {
    const r = carCost({ ...base, populaire: true, cv: 5, salary: 6000, credit: false });
    expect(r.checks.find((c) => c.kind === 'popCv')?.ok).toBe(false);
    expect(r.checks.find((c) => c.kind === 'popSalary')?.ok).toBe(false);
  });

  it('counts months to save', () => {
    expect(monthsToSave(1000, 300)).toBe(4);
    expect(monthsToSave(1000, 0)).toBe(Infinity);
  });
});
