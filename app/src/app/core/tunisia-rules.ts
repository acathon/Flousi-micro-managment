/**
 * Tunisian rules and prices that matter to a private person ("particulier"), with where each
 * figure comes from and when it was read. Everything here is a default the user can change in
 * the app: rules move (each half-year for interest rates, each finance law for taxes).
 *
 * Read on 16 December 2026.
 */

/**
 * Excessive interest rates ("taux excessifs"). A loan above the threshold is excessive under
 * Tunisian rules. The threshold is the average effective rate + 20 %. Second half of 2026,
 * set by the Minister of Finance's order published in the JORT on 31 July 2026.
 */
export const RATES = {
  period: '2026-S2',
  consumerAverage: 11.23,
  consumerThreshold: 13.47,
  leasingAverage: 13.37,
  leasingThreshold: 16.04,
  source: 'Arrêté du ministre des Finances, JORT du 31 juillet 2026 (seuils du 2e semestre 2026)',
} as const;

/**
 * Banks usually keep monthly repayments under 40 % of the net salary. This is common bank
 * practice, not a law: Flousi shows it as a warning, never as a block.
 */
export const DEBT_RATIO_PRACTICE = 0.4;

/**
 * Car loans as one big public bank (STB) describes them, December 2026: share of the price it
 * lends by fiscal power, and the longest term. Other banks differ (BTE: 80 % new, 70 % used).
 */
export const CAR_LOAN = {
  shareFor(cv: number): number {
    if (cv <= 4) return 0.8;
    if (cv >= 9) return 0.3;
    return 0.6;
  },
  maxMonths(used: boolean): number {
    return used ? 60 : 84;
  },
  /** STB lends on used cars up to 4 years old */
  usedMaxAge: 4,
  source: 'STB, page Crédit auto (décembre 2026)',
} as const;

export type Fuel = 'essence' | 'diesel';

/** Vignette 2026 for private cars, DT, by fiscal power (Ministry of Finance tariffs). */
const VIGNETTE_2026: { upTo: number; essence: number; diesel: number }[] = [
  { upTo: 4, essence: 65, diesel: 215 },
  { upTo: 7, essence: 130, diesel: 280 },
  { upTo: 8, essence: 180, diesel: 330 },
  { upTo: 9, essence: 180, diesel: 405 },
  { upTo: 11, essence: 230, diesel: 455 },
  { upTo: 13, essence: 1050, diesel: 1275 },
  { upTo: 15, essence: 1400, diesel: 1625 },
  { upTo: Infinity, essence: 2100, diesel: 2325 },
];

export function vignette(cv: number, fuel: Fuel): number {
  const row = VIGNETTE_2026.find((r) => cv <= r.upTo)!;
  return row[fuel];
}

/** Pump prices, DT per litre, as reported in June and October 2026 (fixed by the state). */
export const FUEL_PRICE: Record<Fuel, number> = { essence: 2.525, diesel: 2.205 };

/**
 * "Voiture populaire": a new car of at most 4 fiscal horsepower with lower taxes. The buyer's
 * net monthly salary must stay under 10 × SMIG (single) or 15 × SMIG (couple, combined).
 * The car can be renewed only 7 years after the previous one.
 */
export const VOITURE_POPULAIRE = {
  maxCv: 4,
  salaryCap(couple: boolean, day: string): number {
    const from2027 = day >= '2027-01-01';
    if (couple) return from2027 ? 8736 : 8321.04;
    return from2027 ? 5824 : 5547.36;
  },
  /** catalogue prices seen in December 2026, cheapest and dearest model */
  priceRange: [28457, 35000] as const,
  source: 'automobile.tn, guide Voitures populaires (décembre 2026)',
} as const;
