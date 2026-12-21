import { Catalogue, DealsSnapshot, ProductDeal } from './models';
import { diffDays } from './dates';

/**
 * Reads today's supermarket catalogues and discounts straight from prefero.tn,
 * on the phone. No server: the app downloads two public pages and reads them here.
 *
 * Everything that depends on prefero's wording lives in this file and is covered
 * by prefero.spec.ts. If prefero changes its pages, this is the file to fix.
 */

export const PREFERO = 'https://www.prefero.tn';
export const CATALOGUES_PAGE = `${PREFERO}/categories/supermarches`;
export const DISCOUNTS_PAGE = `${PREFERO}/bons-plans/page/1?pageSize=144&sortOption=recent`;

/** prefero.tn store slug → our store key and display name */
export const STORES: Record<string, [key: string, name: string]> = {
  aziza: ['aziza', 'Aziza'],
  'magasin-generale': ['mg', 'MG'],
  monoprix: ['monoprix', 'Monoprix'],
  geant: ['geant', 'Géant'],
  carrefour: ['carrefour', 'Carrefour'],
  'carrefour-market': ['carrefour-market', 'Carrefour Market'],
  'carrefour-express': ['carrefour-express', 'Carrefour Express'],
  biwai: ['biwai', 'Biwai'],
};

/** What we keep from one link on a prefero page. */
export interface Card {
  href: string;
  lines: string[];
  title: string | null;
  alts: string[];
  image: string | null;
  /** the shop's logo, when the card shows one (prefero keeps them under /logos/) */
  logo: string | null;
}

const DATES = /Du\s*(\d{2})\/(\d{2})\/(\d{4})\s*au\s*(\d{2})\/(\d{2})\/(\d{4})/;
const TITLE_DATE_SUFFIX = /\s+du\s+\d{4}-\d{2}-\d{2}\s+au\s+\d{4}-\d{2}-\d{2}\s*$/i;
const MONEY = /^(\d[\d\s  ]*(?:[.,]\d{1,3})?)\s*(?:DT|TND)?$/i;
const REMISE = /^Remise\b/i;
const ICON_WORD = /^[a-z]+(?:_[a-z]+)+$/; // material icon ligatures such as error_outline
const STATUS_WORD = /^(DERNIER JOUR|JUSQU.À DEMAIN|EN COURS|BIENTÔT|NOUVEAU)$/i;
const BADGE = /^[-−–]\s*\d+(?:[.,]\d+)?\s*%$/; // '- 20%' discount badges

/** '78.40' → 78.4, '1 799,000' → 1799, '112.00 DT' → 112 */
export function parseMoney(text: string): number | null {
  const match = MONEY.exec(text.trim());
  if (!match) return null;
  const value = Number(match[1].replace(/[\s  ]/g, '').replace(',', '.'));
  return Number.isFinite(value) ? Math.round(value * 1000) / 1000 : null;
}

/** The path of a prefero link, whether the page wrote it absolute or relative. */
function pathOf(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?prefero\.tn/i, '');
}

function absolute(href: string): string {
  return /^https?:\/\//i.test(href) ? href : PREFERO + (href.startsWith('/') ? '' : '/') + href;
}

/** The text of an element as separate lines, like what a person sees. */
function textLines(el: Element): string[] {
  const lines: string[] = [];
  const walker = el.ownerDocument.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const part of (node.textContent ?? '').split('\n')) {
      const line = part.replace(/\s+/g, ' ').trim();
      if (line) lines.push(line);
    }
  }
  return lines;
}

function srcOf(img: Element): string | null {
  const src = img.getAttribute('src') || img.getAttribute('data-src');
  return src && !src.startsWith('data:') ? absolute(src) : null;
}

const isLogo = (src: string) => /\/logos\//i.test(src);

/** The card's picture: its first image that is not a shop logo. */
function imageOf(el: Element | null): string | null {
  for (const img of Array.from(el?.querySelectorAll('img') ?? [])) {
    const src = srcOf(img);
    if (src && !isLogo(src)) return src;
  }
  return null;
}

function logoOf(el: Element): string | null {
  for (const img of Array.from(el.querySelectorAll('img'))) {
    const src = srcOf(img);
    if (src && isLogo(src)) return src;
  }
  return null;
}

/** All links on a page whose path starts with `/{section}/`. */
export function readCards(doc: Document, section: 'catalogues' | 'promos'): Card[] {
  return Array.from(doc.querySelectorAll('a[href]'))
    .filter((a) => pathOf(a.getAttribute('href') ?? '').startsWith(`/${section}/`))
    .map((a) => {
      const p = a.querySelector('p');
      return {
        href: pathOf(a.getAttribute('href') ?? ''),
        lines: textLines(a),
        title: p ? textLines(p).join(' ') || null : null,
        alts: Array.from(a.querySelectorAll('img'))
          .map((img) => img.getAttribute('alt') ?? '')
          .filter(Boolean),
        image: imageOf(a),
        logo: logoOf(a),
      };
    });
}

function cleanTitle(title: string): string {
  return title.replace(/\s+/g, ' ').trim().replace(TITLE_DATE_SUFFIX, '').trim();
}

/** Title from the card's <p>, else its first line that is not a status, an icon or the dates. */
function titleOf(card: Card): string {
  if (card.title) return cleanTitle(card.title);
  const line = card.lines.find(
    (l) => !ICON_WORD.test(l) && !STATUS_WORD.test(l) && !/^Du\s*\d/.test(l) && !/^au\s*\d/.test(l) && l.length > 2,
  );
  return line ? cleanTitle(line) : '';
}

function isoDate(d: string, m: string, y: string): string | null {
  const key = `${y}-${m}-${d}`;
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(d) ? null : key;
}

/** Supermarket catalogues valid today, the ones ending soonest first. */
export function parseCatalogues(cards: Card[], today: string): Catalogue[] {
  const seen = new Set<string>();
  const result: Catalogue[] = [];
  for (const card of cards) {
    const href = card.href.split('?')[0];
    const parts = href.replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length < 3 || parts[0] !== 'catalogues' || seen.has(href)) continue;
    const store = STORES[parts[1]];
    if (!store) continue;
    const dates = DATES.exec(card.lines.join('\n'));
    if (!dates) continue; // old catalogues only say "Expiré le ..."
    const validFrom = isoDate(dates[1], dates[2], dates[3]);
    const validTo = isoDate(dates[4], dates[5], dates[6]);
    if (!validFrom || !validTo || validFrom > today || validTo < today) continue;
    const title = titleOf(card);
    if (!title) continue;
    seen.add(href);
    result.push({
      id: parts[2].split('-').pop() ?? parts[2],
      store: store[0],
      store_name: store[1],
      title,
      valid_from: validFrom,
      valid_to: validTo,
      days_left: diffDays(validTo, today),
      url: absolute(href),
      image: card.image,
      source: 'prefero.tn',
    });
  }
  return result.sort((a, b) => a.days_left - b.days_left || a.store_name.localeCompare(b.store_name));
}

/** 'yves-rocher' → 'Yves Rocher' */
function slugName(slug: string): string {
  return slug
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** For comparing names: lower case, no accents, letters and digits only. */
function simple(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function productId(href: string): string {
  const query = href.split('?')[1] ?? '';
  return new URLSearchParams(query).get('productId') ?? '';
}

/** Products with a crossed-out price, biggest discount first. */
export function parseProducts(cards: Card[], limit = 120): ProductDeal[] {
  const seen = new Set<string>();
  const result: ProductDeal[] = [];
  for (const card of cards) {
    const parts = card.href.split('?')[0].replace(/^\/+|\/+$/g, '').split('/');
    if (parts.length < 2 || parts[0] !== 'promos') continue;
    const id = productId(card.href);
    const key = id || card.href;
    if (seen.has(key)) continue;

    const prices: number[] = [];
    const texts: string[] = [];
    for (const line of card.lines) {
      if (/^(DT|TND)$/i.test(line) || REMISE.test(line) || BADGE.test(line) || ICON_WORD.test(line)) continue;
      const value = parseMoney(line);
      if (value !== null) prices.push(value);
      else if (line.length > 1 && !texts.includes(line)) texts.push(line);
    }
    if (prices.length === 0) continue;
    const price = prices[0];
    const oldPrice = prices.length > 1 && prices[1] > price ? prices[1] : null;
    if (oldPrice === null) continue; // not a discount

    // prefero cards show the brand ("Samsung") above the product, and the product's full name
    // is often only in the picture's alt text. The shop's logo ("Fnac") is an image too.
    const shop = slugName(parts[1]);
    const isShop = (text: string) => simple(text) === simple(shop);
    const productAlt = card.alts.find((a) => !isShop(a)) ?? null;
    const name = [productAlt, ...texts.filter((t) => !isShop(t))]
      .filter((t): t is string => !!t)
      .reduce<string | null>((best, t) => (best === null || t.length > best.length ? t : best), null);
    if (!name) continue;
    const label = texts.find((t) => t !== name && !isShop(t) && t.length <= 30);
    const brand = label ?? card.alts.find(isShop) ?? shop;
    const shopName = STORES[parts[1]]?.[1] ?? card.alts.find(isShop) ?? shop;
    seen.add(key);
    result.push({
      id: id || key,
      name,
      brand,
      price,
      old_price: oldPrice,
      discount_pct: Math.round(((oldPrice - price) / oldPrice) * 100),
      url: absolute(card.href),
      image: card.image,
      shop: parts[1],
      shop_name: shopName,
      shop_logo: card.logo,
      source: 'prefero.tn',
    });
  }
  return result
    .sort((a, b) => (b.discount_pct ?? 0) - (a.discount_pct ?? 0) || a.price - b.price)
    .slice(0, limit);
}

const PAGE_ALT = /[-–—]\s*Page\s+(\d+)\s*$/i;

/** First address of a srcset ("a.jpg 1x, b.jpg 2x" → the largest). */
function largestFromSrcset(srcset: string | null): string | null {
  if (!srcset) return null;
  const parts = srcset.split(',').map((p) => p.trim().split(/\s+/)).filter((p) => p[0]);
  if (parts.length === 0) return null;
  const width = (p: string[]) => Number.parseFloat(p[1] ?? '1') || 1;
  return parts.reduce((best, p) => (width(p) > width(best) ? p : best))[0];
}

/**
 * The page pictures of one catalogue, in order. prefero shows each page as an image whose
 * alt text ends with "- Page N"; lazy images keep their address in data-src or srcset.
 */
export function parseCataloguePages(doc: Document): string[] {
  const pages = new Map<number, string>();
  for (const img of Array.from(doc.querySelectorAll('img[alt]'))) {
    const match = PAGE_ALT.exec(img.getAttribute('alt') ?? '');
    if (!match) continue;
    const n = Number(match[1]);
    if (pages.has(n)) continue;
    const candidates = [
      img.getAttribute('data-src'),
      img.getAttribute('data-lazy-src'),
      largestFromSrcset(img.getAttribute('data-srcset')),
      largestFromSrcset(img.getAttribute('srcset')),
      img.getAttribute('src'),
    ];
    const src = candidates.find((c): c is string => !!c && !c.startsWith('data:'));
    if (src) pages.set(n, absolute(src));
  }
  return [...pages.entries()].sort((a, b) => a[0] - b[0]).map(([, src]) => src);
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function readPage(fetchFn: Fetch, url: string, signal?: AbortSignal): Promise<Document> {
  const response = await fetchFn(url, { signal, headers: { Accept: 'text/html', 'Accept-Language': 'fr-TN,fr' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return new DOMParser().parseFromString(await response.text(), 'text/html');
}

/** Downloads the two prefero pages (one after the other) and reads them. */
export async function fetchDeals(
  today: string,
  fetchFn: Fetch = (url, init) => fetch(url, init),
  signal?: AbortSignal,
): Promise<DealsSnapshot> {
  const catalogues = parseCatalogues(readCards(await readPage(fetchFn, CATALOGUES_PAGE, signal), 'catalogues'), today);
  let products: ProductDeal[] = [];
  try {
    products = parseProducts(readCards(await readPage(fetchFn, DISCOUNTS_PAGE, signal), 'promos'));
  } catch (err) {
    if (catalogues.length === 0) throw err; // a missing discounts page alone is not worth an error
  }
  if (catalogues.length === 0 && products.length === 0) throw new Error('prefero.tn: nothing found on the pages');
  return { updated_at: new Date().toISOString(), source: 'prefero.tn', catalogues, products };
}

/** Downloads one catalogue page on prefero.tn and returns its page pictures, in order. */
export async function fetchCataloguePages(
  url: string,
  fetchFn: Fetch = (u, init) => fetch(u, init),
  signal?: AbortSignal,
): Promise<string[]> {
  if (!/^https:\/\/(www\.)?prefero\.tn\/catalogues\//i.test(url)) throw new Error(`not a prefero catalogue: ${url}`);
  const pages = parseCataloguePages(await readPage(fetchFn, url.split('?')[0], signal));
  if (pages.length === 0) throw new Error(`${url}: no pages found`);
  return pages;
}
