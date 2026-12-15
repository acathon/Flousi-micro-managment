import { Lang } from './models';

/** Rounds to the millime, the smallest Tunisian unit. */
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Tunisian dinars the way receipts write them: 3 decimals, comma in French and
 * Arabic (21,250), dot in English (21.250). Thousands get a thin space: 1 295.
 */
export function formatMoney(value: number, lang: Lang, decimals: 0 | 3 = 3): string {
  const negative = value < 0;
  const fixed = Math.abs(round3(value)).toFixed(decimals);
  const [whole, frac] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sep = lang === 'en' ? '.' : ',';
  return (negative ? '−' : '') + grouped + (frac ? sep + frac : '');
}

/** Whole dinars for compact places, rounded down so we never promise money that isn't there. */
export function formatDinars(value: number, lang: Lang): string {
  return formatMoney(value < 0 ? -Math.floor(-value) : Math.floor(value), lang, 0);
}

export function currencyLabel(lang: Lang): string {
  return lang === 'ar' ? 'د.ت' : 'DT';
}

/** Reads what a person types: "18,450", "18.450", "1 295", "12" → number, else null. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,3})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value > 0 ? round3(value) : null;
}
