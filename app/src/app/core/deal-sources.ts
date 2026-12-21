import { fetchCpromoDeals } from './cpromo';
import { fetchLcCatalogues, fetchLcPages } from './lescatalogues';
import { Catalogue, DealsSnapshot, ProductDeal } from './models';
import { Fetch, fetchCataloguePages, fetchDeals } from './prefero';

/**
 * Where Flousi's deals come from, all read like a browser would, with no server of ours:
 * - prefero.tn: supermarket catalogues and the day's discounts (prefero.ts), the main source;
 * - cpromo.tn: discounts of Tunisian online shops (cpromo.ts);
 * - lescatalogues.tn: catalogues prefero misses, such as Géant's (lescatalogues.ts).
 * A source that fails is left out; the others still show.
 */

export const SOURCE_SITES = ['prefero.tn', 'cpromo.tn', 'lescatalogues.tn'] as const;

/** For comparing titles: lower case, no accents, words of 4 letters or more that say something. */
const DULL = new Set(['catalogue', 'catalog', 'promos', 'promo', 'promotions', 'tunisie', 'semaine', 'offres', 'magasin', 'general', 'flyer']);
function words(text: string): Set<string> {
  return new Set(
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !DULL.has(w)),
  );
}

/**
 * The same catalogue read on two sites: same store and same last day, and the same first day
 * or a shared word in the title ("Hiver" and "chauffage" are two MG catalogues ending the same day).
 */
export function sameCatalogue(a: Catalogue, b: Catalogue): boolean {
  if (a.store !== b.store || a.valid_to !== b.valid_to) return false;
  if (a.valid_from === b.valid_from) return true;
  const store = words(`${a.store_name} ${b.store_name}`);
  const aw = words(a.title);
  return [...words(b.title)].some((w) => aw.has(w) && !store.has(w));
}

/** `base` first (prefero), then what `extra` adds; ending soonest first, as prefero.ts sorts them. */
export function mergeCatalogues(base: Catalogue[], extra: Catalogue[]): Catalogue[] {
  const all = [...base];
  for (const c of extra) {
    if (!all.some((b) => b.id === c.id || sameCatalogue(b, c))) all.push(c);
  }
  return all.sort((a, b) => a.days_left - b.days_left || a.store_name.localeCompare(b.store_name));
}

/** All products, each once; biggest discount first. */
export function mergeProducts(base: ProductDeal[], extra: ProductDeal[]): ProductDeal[] {
  const seen = new Set(base.map((p) => p.id));
  const all = [...base, ...extra.filter((p) => !seen.has(p.id))];
  return all.sort((a, b) => (b.discount_pct ?? 0) - (a.discount_pct ?? 0) || a.price - b.price);
}

/** The sites a snapshot holds something from, in SOURCE_SITES order: 'prefero.tn, cpromo.tn'. */
export function sourcesOf(snapshot: Pick<DealsSnapshot, 'catalogues' | 'products' | 'source'>): string {
  const used = new Set<string>();
  for (const item of [...snapshot.catalogues, ...snapshot.products]) used.add(item.source ?? 'prefero.tn');
  if (used.size === 0) return snapshot.source;
  return SOURCE_SITES.filter((s) => used.has(s)).join(', ');
}

/**
 * Reads every source (one after the other, to be gentle) and merges them. Fails only when
 * nothing at all could be read. `lescatalogues: false` leaves that site out (the phone reads it
 * apart, once a day).
 */
export async function fetchAllDeals(
  today: string,
  options: { fetchFn?: Fetch; signal?: AbortSignal; lescatalogues?: boolean } = {},
): Promise<DealsSnapshot> {
  const fetchFn: Fetch = options.fetchFn ?? ((url, init) => fetch(url, init));
  const { signal } = options;
  const errors: string[] = [];
  let catalogues: Catalogue[] = [];
  let products: ProductDeal[] = [];

  try {
    const prefero = await fetchDeals(today, fetchFn, signal);
    catalogues = prefero.catalogues;
    products = prefero.products;
  } catch (err) {
    if (signal?.aborted) throw err;
    errors.push(String(err));
  }
  try {
    products = mergeProducts(products, await fetchCpromoDeals(fetchFn, signal));
  } catch (err) {
    if (signal?.aborted) throw err;
    errors.push(`cpromo.tn: ${String(err)}`);
  }
  if (options.lescatalogues !== false) {
    try {
      catalogues = mergeCatalogues(catalogues, await fetchLcCatalogues(today, fetchFn, signal));
    } catch (err) {
      if (signal?.aborted) throw err;
      errors.push(`lescatalogues.tn: ${String(err)}`);
    }
  }
  if (catalogues.length === 0 && products.length === 0) throw new Error(errors.join(' · ') || 'no deals found');
  const snapshot: DealsSnapshot = { updated_at: new Date().toISOString(), source: '', catalogues, products };
  snapshot.source = sourcesOf(snapshot);
  if (errors.length > 0) snapshot.errors = errors;
  return snapshot;
}

/** The page pictures of a catalogue, from the site it was read on. */
export function cataloguePages(url: string, fetchFn?: Fetch, signal?: AbortSignal): Promise<string[]> {
  if (/^https:\/\/(www\.)?lescatalogues\.tn\//i.test(url)) return fetchLcPages(url, fetchFn, signal);
  return fetchCataloguePages(url, fetchFn, signal);
}
