export type Lang = 'fr' | 'ar' | 'en';

export type CategoryId = 'groceries' | 'cafe' | 'shopping' | 'transport' | 'health' | 'other';

export const CATEGORIES: CategoryId[] = ['groceries', 'cafe', 'shopping', 'transport', 'health', 'other'];

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  groceries: '#00D09E',
  cafe: '#FFB547',
  shopping: '#0068FF',
  transport: '#6DB6FE',
  other: '#9DB8AE',
  health: '#F27BA8',
};

export interface Bill {
  id: string;
  label: string;
  amount: number;
}

export interface Plan {
  salary: number;
  /** 0.05 to 0.2: set aside the day the salary arrives */
  savingsRate: number;
  bills: Bill[];
  /** first day of the salary month, YYYY-MM-DD */
  cycleStart: string;
  /** next salary day, YYYY-MM-DD (exclusive end of this cycle) */
  nextPayday: string;
}

export interface Expense {
  id: string;
  amount: number;
  category: CategoryId;
  /** local day, YYYY-MM-DD */
  day: string;
  /** local time, HH:mm */
  time: string;
  store?: string;
  note?: string;
  source: 'manual' | 'receipt';
}

export interface PastCycle {
  start: string;
  end: string;
  salary: number;
  saved: number;
  spent: number;
  leftover: number;
}

export type GoalKind = 'car' | 'console' | 'phone' | 'travel' | 'home' | 'other';

export const GOAL_KINDS: GoalKind[] = ['car', 'console', 'phone', 'travel', 'home', 'other'];

/** Something to buy: an Xbox, a used car. Its money comes from moves (GoalMove). */
export interface Goal {
  id: string;
  name: string;
  kind: GoalKind;
  /** price to reach, DT */
  target: number;
  /** optional date to have it by, YYYY-MM-DD; without it Flousi aims for the earliest date */
  deadline?: string;
  createdAt: string;
  /** words to look for in the deals, e.g. "xbox series" */
  watch?: string;
  /** cheapest matching deal seen so far */
  best?: { price: number; name: string; url: string; day: string };
  done?: boolean;
}

export type SeasonId = 'ramadan' | 'aid' | 'rentree' | 'ete';

export const SEASONS: SeasonId[] = ['ramadan', 'aid', 'rentree', 'ete'];

export interface SeasonFund {
  id: SeasonId;
  on: boolean;
  /** what the season costs on top of a normal month, DT */
  target: number;
}

/**
 * Money put aside for a goal or a season fund. fundId is a goal id or "season:<id>".
 * fromBudget: taken from this month's spending money (round-ups, a won challenge), so it
 * lowers the daily budget; otherwise it comes from savings already set aside.
 */
export interface GoalMove {
  id: string;
  fundId: string;
  amount: number;
  day: string;
  source: 'manual' | 'plan' | 'roundup' | 'challenge';
  fromBudget: boolean;
}

export interface RoundUp {
  on: boolean;
  fundId: string | null;
}

/** A product to look for in the day's deals, e.g. "lait delice" or "cafe bondin". */
export interface WatchItem {
  id: string;
  words: string;
  addedAt: string;
}

/** The daily notification of the list's best deals. time is local HH:mm. */
export interface DealAlerts {
  on: boolean;
  time: string;
}

export interface AppData {
  version: 1;
  lang: Lang;
  plan: Plan | null;
  expenses: Expense[];
  history: PastCycle[];
  goals: Goal[];
  seasons: SeasonFund[];
  moves: GoalMove[];
  roundUp: RoundUp;
  watchlist: WatchItem[];
  alerts: DealAlerts;
}

export const EMPTY_DATA: AppData = {
  version: 1,
  lang: 'fr',
  plan: null,
  expenses: [],
  history: [],
  goals: [],
  seasons: [],
  moves: [],
  roundUp: { on: false, fundId: null },
  watchlist: [],
  // after the GitHub copy of 09:23 (see .github/workflows/deals.yml), with room for its delays
  alerts: { on: false, time: '10:00' },
};

export interface Catalogue {
  id: string;
  store: string;
  store_name: string;
  title: string;
  valid_from: string;
  valid_to: string;
  days_left: number;
  url: string;
  image?: string | null;
  /** the site it was read on: 'prefero.tn', 'lescatalogues.tn'… */
  source?: string;
}

export interface ProductDeal {
  id: string;
  name: string;
  brand?: string | null;
  price: number;
  old_price?: number | null;
  discount_pct?: number | null;
  url: string;
  image?: string | null;
  /** the shop that sells it: prefero's slug ("fnac"), its name ("Fnac") and its logo picture */
  shop?: string;
  shop_name?: string;
  shop_logo?: string | null;
  /** the site it was read on: 'prefero.tn', 'cpromo.tn'… */
  source?: string;
}

export interface DealsSnapshot {
  updated_at: string;
  source: string;
  catalogues: Catalogue[];
  products: ProductDeal[];
  /** sources that could not be read this time (shown on the GitHub run page) */
  errors?: string[];
}
