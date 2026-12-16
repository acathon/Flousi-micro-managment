/**
 * The real cost of a car over the years you keep it: price, credit interest, fuel, vignette,
 * insurance and the rest, checked against Tunisian rules (tunisia-rules.ts). Pure functions.
 */

import { round3 } from './money';
import { CAR_LOAN, DEBT_RATIO_PRACTICE, Fuel, FUEL_PRICE, RATES, vignette, VOITURE_POPULAIRE } from './tunisia-rules';

export interface CarInput {
  price: number;
  used: boolean;
  /** buying under the voiture populaire scheme */
  populaire: boolean;
  cv: number;
  fuel: Fuel;
  litresPer100: number;
  kmPerYear: number;
  /** DT per litre; defaults to the pump price */
  fuelPrice?: number;
  insurancePerYear: number;
  /** maintenance, visite technique, parking… */
  otherPerYear: number;
  years: number;
  credit: boolean;
  down: number;
  ratePct: number;
  months: number;
  salary: number;
  couple: boolean;
  today: string;
}

export type CheckKind = 'rate' | 'ratio' | 'share' | 'months' | 'popCv' | 'popSalary';

export interface Check {
  kind: CheckKind;
  ok: boolean;
  value: number;
  limit: number;
}

export interface CarResult {
  loan: number;
  monthly: number;
  interest: number;
  fuelPerYear: number;
  vignette: number;
  runningPerYear: number;
  totalCost: number;
  perMonth: number;
  /** smallest down payment the bank rule allows */
  minDown: number;
  maxMonths: number;
  checks: Check[];
}

/** Fixed monthly payment of a loan (French amortisation, the one Tunisian banks use). */
export function monthlyPayment(principal: number, ratePct: number, months: number): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = ratePct / 1200;
  if (r === 0) return round3(principal / months);
  return round3((principal * r) / (1 - Math.pow(1 + r, -months)));
}

export function carCost(x: CarInput): CarResult {
  const share = CAR_LOAN.shareFor(x.cv);
  const minDown = round3(x.price * (1 - share));
  const maxMonths = CAR_LOAN.maxMonths(x.used);
  const loan = x.credit ? Math.max(0, round3(x.price - x.down)) : 0;
  const monthly = x.credit ? monthlyPayment(loan, x.ratePct, x.months) : 0;
  const interest = x.credit ? Math.max(0, round3(monthly * x.months - loan)) : 0;

  const fuelPerYear = round3((x.kmPerYear / 100) * x.litresPer100 * (x.fuelPrice ?? FUEL_PRICE[x.fuel]));
  const vig = vignette(x.cv, x.fuel);
  const runningPerYear = round3(fuelPerYear + vig + x.insurancePerYear + x.otherPerYear);
  const totalCost = round3(x.price + interest + runningPerYear * x.years);
  const perMonth = round3(totalCost / Math.max(1, x.years * 12));

  const checks: Check[] = [];
  if (x.credit) {
    checks.push({ kind: 'rate', ok: x.ratePct <= RATES.consumerThreshold, value: x.ratePct, limit: RATES.consumerThreshold });
    if (x.salary > 0) checks.push({ kind: 'ratio', ok: monthly <= x.salary * DEBT_RATIO_PRACTICE, value: monthly, limit: round3(x.salary * DEBT_RATIO_PRACTICE) });
    checks.push({ kind: 'share', ok: x.down >= minDown, value: x.down, limit: minDown });
    checks.push({ kind: 'months', ok: x.months <= maxMonths, value: x.months, limit: maxMonths });
  }
  if (x.populaire) {
    checks.push({ kind: 'popCv', ok: x.cv <= VOITURE_POPULAIRE.maxCv, value: x.cv, limit: VOITURE_POPULAIRE.maxCv });
    if (x.salary > 0) {
      const cap = VOITURE_POPULAIRE.salaryCap(x.couple, x.today);
      checks.push({ kind: 'popSalary', ok: x.salary <= cap, value: x.salary, limit: cap });
    }
  }

  return { loan, monthly, interest, fuelPerYear, vignette: vig, runningPerYear, totalCost, perMonth, minDown, maxMonths, checks };
}

/** Months of saving `perMonth` to pay `amount` cash (Infinity if nothing is saved). */
export function monthsToSave(amount: number, perMonth: number): number {
  if (amount <= 0) return 0;
  if (perMonth <= 0) return Infinity;
  return Math.ceil(amount / perMonth - 1e-9);
}
