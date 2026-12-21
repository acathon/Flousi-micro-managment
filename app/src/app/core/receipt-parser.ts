/**
 * Reads the text that ML Kit finds on a Tunisian till receipt and picks out the
 * store, the total and the date. OCR text is messy: every rule here has a test.
 */

/**
 * receipt: a shop's till receipt. card: a card terminal slip for an approved payment
 * (the same money as the shop's receipt). rejected: a card slip for a payment that did
 * not go through. withdrawal: a cash machine slip (cash taken out, not a spend yet).
 */
export type ReceiptKind = 'receipt' | 'card' | 'rejected' | 'withdrawal';

export interface ReceiptDraft {
  kind?: ReceiptKind;
  total?: number;
  store?: string;
  /** YYYY-MM-DD */
  day?: string;
  /** HH:mm */
  time?: string;
}

const STORES: [RegExp, string][] = [
  [/CARREFOUR\s*MARKET/, 'Carrefour Market'],
  [/CARREFOUR\s*EXPRESS/, 'Carrefour Express'],
  [/CARREFOUR/, 'Carrefour'],
  [/MAGASIN\s*G[EÉ]N[EÉ]RAL|\bM\.?G\b/, 'MG'],
  [/AZIZA/, 'Aziza'],
  [/MONOPRIX/, 'Monoprix'],
  [/G[EÉ]ANT/, 'Géant'],
  [/BIWA[IÏ]|BEN\s*YAGHLEN|\bBYS\b/, 'Biwai'],
];

const REJECTED = /TRANSACTION\s*(?:REJET|REFUS|ANNUL)|REJET[EÉ]E|REFUS[EÉ]E|NON\s*(?:ABOUTIE?|AUTORIS)|[EÉ]CHOU[EÉ]E|ANNUL[EÉ]E/;
const WITHDRAWAL = /RETRAIT|D'ARGENT|\bGAB\b|\bDAB\b|DISTRIBUTEUR/;
const CARD_SLIP = /APPROUV[EÉ]E|ACCEPT[EÉ]E|TICKET\s*CLIENT|\bN\.?\s*AUT\b|\bTERMINAL\b/;

function kindOf(upper: string): ReceiptKind {
  if (REJECTED.test(upper)) return 'rejected';
  if (WITHDRAWAL.test(upper)) return 'withdrawal';
  if (CARD_SLIP.test(upper)) return 'card';
  return 'receipt';
}

// Ordered by trust: the first keyword found wins.
const TOTAL_KEYWORDS = [/NET\s*[AÀ]\s*PAYER/, /TOTAL\s*T\.?T\.?C/, /(?<!SOUS[\s-]?)TOTAL/, /[AÀ]\s*PAYER/, /MONTANT/];
const NOT_A_TOTAL = /ESP[EÈ]CES?|RENDU|MONNAIE|CB\b|CARTE|TVA|REMISE|FIDELIT|POINTS?|SOUS[\s-]?TOTAL/;

// 18,450  18.450  1 295,000  12,5  (TND has 3 decimals, OCR sometimes drops one)
const AMOUNT = /(?<![\d.,])(\d{1,3}(?:[\s.]\d{3})*|\d+)[.,](\d{1,3})(?![\d])/g;

function amountsIn(line: string): number[] {
  const out: number[] = [];
  for (const m of line.matchAll(AMOUNT)) {
    const whole = m[1].replace(/[\s.]/g, '');
    const frac = m[2].padEnd(3, '0');
    const value = Number(`${whole}.${frac}`);
    if (value > 0 && value < 100000) out.push(value);
  }
  return out;
}

function findTotal(lines: string[]): number | undefined {
  for (const keyword of TOTAL_KEYWORDS) {
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i];
      if (!keyword.test(line) || (NOT_A_TOTAL.test(line) && !/NET\s*[AÀ]\s*PAYER|TOTAL\s*T\.?T\.?C/.test(line))) continue;
      const here = amountsIn(line);
      if (here.length) return here[here.length - 1];
      const next = lines[i + 1] ? amountsIn(lines[i + 1]) : [];
      if (next.length) return next[0];
    }
  }
  const candidates = lines.filter((l) => !NOT_A_TOTAL.test(l)).flatMap(amountsIn);
  return candidates.length ? Math.max(...candidates) : undefined;
}

function findDate(text: string): { day?: string; time?: string } {
  const result: { day?: string; time?: string } = {};
  const d = text.match(/\b(\d{2})[\/.-](\d{2})[\/.-](\d{4}|\d{2})\b/);
  if (d) {
    const day = Number(d[1]);
    const month = Number(d[2]);
    const year = d[3].length === 2 ? 2000 + Number(d[3]) : Number(d[3]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12 && year >= 2000 && year <= 2100) {
      result.day = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const t = text.match(/\b([01]\d|2[0-3])[:hH]([0-5]\d)\b/);
  if (t) result.time = `${t[1]}:${t[2]}`;
  return result;
}

export function parseReceipt(text: string): ReceiptDraft {
  const upper = text.toUpperCase();
  const lines = upper.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const kind = kindOf(upper);
  const draft: ReceiptDraft = kind === 'receipt' ? {} : { kind };
  const store = STORES.find(([re]) => re.test(upper));
  if (store) draft.store = store[1];
  const total = findTotal(lines);
  if (total !== undefined) draft.total = total;
  Object.assign(draft, findDate(upper));
  return draft;
}
