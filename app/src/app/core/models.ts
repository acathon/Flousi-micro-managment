export type Lang = 'fr' | 'ar' | 'en';

export type CategoryId = 'groceries' | 'cafe' | 'shopping' | 'transport' | 'health' | 'other';

export const CATEGORIES: CategoryId[] = ['groceries', 'cafe', 'shopping', 'transport', 'health', 'other'];

export const CATEGORY_COLORS: Record<CategoryId, string> = {
  groceries: '#FF6A1A',
  cafe: '#FFB547',
  shopping: '#8B5CF6',
  transport: '#3B5BFF',
  other: '#B9B2D6',
  health: '#14B8A6',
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

export interface AppData {
  version: 1;
  lang: Lang;
  plan: Plan | null;
  expenses: Expense[];
  history: PastCycle[];
}

export const EMPTY_DATA: AppData = { version: 1, lang: 'fr', plan: null, expenses: [], history: [] };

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
}

export interface DealsSnapshot {
  updated_at: string;
  source: string;
  catalogues: Catalogue[];
  products: ProductDeal[];
}
