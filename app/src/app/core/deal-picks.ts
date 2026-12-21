import { addDays } from './dates';
import { normalize } from './goals';
import { Expense, Goal, ProductDeal } from './models';

/** Who sells a deal. Older saved lists have no shop fields, so the link's path stands in. */
export interface Shop {
  key: string;
  name: string;
  logo: string | null;
}

function nameFromSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function shopOf(p: ProductDeal): Shop {
  const slug = p.shop ?? /\/promos\/([^/?#]+)/.exec(p.url)?.[1] ?? '';
  const name = p.shop_name || nameFromSlug(slug) || '?';
  return { key: slug || normalize(name), name, logo: p.shop_logo ?? null };
}

/** What the discount takes off, in dinars (0 without a crossed-out price). */
export function saving(p: ProductDeal): number {
  return p.old_price && p.old_price > p.price ? Math.round((p.old_price - p.price) * 1000) / 1000 : 0;
}

export type DealSort = 'pct' | 'price' | 'save';

export interface DealFilter {
  query: string;
  /** a Shop key, or null for every shop */
  shop: string | null;
  /** smallest discount to keep, in % */
  minPct: number;
  sort: DealSort;
}

const SORTS: Record<DealSort, (a: ProductDeal, b: ProductDeal) => number> = {
  pct: (a, b) => (b.discount_pct ?? 0) - (a.discount_pct ?? 0) || a.price - b.price,
  price: (a, b) => a.price - b.price,
  save: (a, b) => saving(b) - saving(a) || a.price - b.price,
};

/** Deals that hold every searched word (in the name, brand or shop), from the chosen shop, above the chosen discount. */
export function filterDeals(products: ProductDeal[], f: DealFilter): ProductDeal[] {
  const words = normalize(f.query).split(' ').filter(Boolean);
  return products
    .filter((p) => {
      const shop = shopOf(p);
      if (f.shop && shop.key !== f.shop) return false;
      if ((p.discount_pct ?? 0) < f.minPct) return false;
      const text = normalize(`${p.name} ${p.brand ?? ''} ${shop.name}`);
      return words.every((w) => text.includes(w));
    })
    .sort(SORTS[f.sort]);
}

/** The shops in a list of deals, the one with the most deals first. */
export function shopsOf(products: ProductDeal[]): Shop[] {
  const shops = new Map<string, { shop: Shop; n: number }>();
  for (const p of products) {
    const shop = shopOf(p);
    const seen = shops.get(shop.key);
    if (seen) {
      seen.n++;
      seen.shop.logo ??= shop.logo;
    } else shops.set(shop.key, { shop, n: 1 });
  }
  return [...shops.values()].sort((a, b) => b.n - a.n || a.shop.name.localeCompare(b.shop.name)).map((s) => s.shop);
}

export interface GoalPick {
  goal: string;
  deal: ProductDeal;
}

/** Deals that hold every word a goal watches, cheapest first, each deal once. */
export function goalPicks(goals: Goal[], products: ProductDeal[], max = 6): GoalPick[] {
  const picks: GoalPick[] = [];
  const seen = new Set<string>();
  for (const g of goals) {
    if (!g.watch || g.done) continue;
    const words = normalize(g.watch).split(' ').filter((w) => w.length >= 2);
    if (words.length === 0) continue;
    const hits = products
      .filter((p) => p.price > 0 && words.every((w) => normalize(`${p.name} ${p.brand ?? ''}`).includes(w)))
      .sort((a, b) => a.price - b.price);
    for (const deal of hits) {
      if (seen.has(deal.id)) continue;
      seen.add(deal.id);
      picks.push({ goal: g.name, deal });
    }
  }
  return picks.slice(0, max);
}

/** Receipts say "MAGASIN GENERAL" where prefero says "MG". */
const ALIASES: [RegExp, string][] = [[/\bmagasin general[e]?\b/, 'mg']];

function shopWord(name: string): string {
  let n = normalize(name);
  for (const [from, to] of ALIASES) n = n.replace(from, to);
  return n.replace(/ /g, '');
}

/** The shops on the person's own expenses of the last 90 days, the most visited first. */
export function usualShops(expenses: Expense[], today: string): string[] {
  const from = addDays(today, -90);
  const counts = new Map<string, number>();
  for (const e of expenses) {
    if (!e.store || e.day < from) continue;
    const key = shopWord(e.store);
    if (key.length >= 2) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([key]) => key);
}

/** Whether a deal's shop is one of the person's usual shops ("Carrefour Market" matches "Carrefour"). */
export function isUsualShop(name: string, usual: string[]): boolean {
  const n = shopWord(name);
  return n.length >= 2 && usual.some((u) => n.includes(u) || u.includes(n));
}

export interface PriceCheck {
  /** the cheapest deal for the same product, across shops */
  cheapest: ProductDeal;
  /** how many different shops have it on sale */
  shops: number;
}

/** "128 Go" and "128Go" are the same size. */
const SIZE = /\b(\d+) (go|gb|to|tb|ml|cl|kg|g|l|w|cm|mm)\b/g;

function tokens(p: ProductDeal): Set<string> {
  const text = normalize(`${p.name} ${p.brand ?? ''}`).replace(SIZE, '$1$2');
  return new Set(text.split(' ').filter((w) => w.length >= 2));
}

/** Two names hold mostly the same words: at least 3 words and 75 % in common. */
function sameProduct(a: Set<string>, b: Set<string>): boolean {
  if (a.size < 3 || b.size < 3) return false;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared) >= 0.75;
}

/**
 * The same product on sale in more than one shop, by deal id. Only deals in the list are compared:
 * a shop's regular price is not known.
 */
export function comparePrices(products: ProductDeal[]): Map<string, PriceCheck> {
  const words = products.map(tokens);
  const group = products.map((_, n) => n);
  const root = (n: number): number => (group[n] === n ? n : (group[n] = root(group[n])));
  for (let a = 0; a < products.length; a++) {
    for (let b = a + 1; b < products.length; b++) {
      if (root(a) !== root(b) && sameProduct(words[a], words[b])) group[root(b)] = root(a);
    }
  }
  const groups = new Map<number, ProductDeal[]>();
  products.forEach((p, n) => groups.set(root(n), [...(groups.get(root(n)) ?? []), p]));

  const result = new Map<string, PriceCheck>();
  for (const items of groups.values()) {
    const shops = new Set(items.map((p) => shopOf(p).key)).size;
    if (shops < 2) continue;
    const cheapest = items.reduce((best, p) => (p.price < best.price ? p : best));
    for (const p of items) result.set(p.id, { cheapest, shops });
  }
  return result;
}
