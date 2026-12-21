import { diffDays } from './dates';
import { Catalogue } from './models';
import { Fetch, readPage } from './prefero';

/**
 * Reads supermarket catalogues from lescatalogues.tn, for the stores and weeks prefero.tn misses
 * (on 21 Dec 2026: Géant, and MG's winter catalogue). One page per store, read like a browser would;
 * robots.txt allows these pages. Its pages give dates as free text ("Du 16-12-2026 au 22-12-2026",
 * "Valable jusqu'au 03 janvier 2027"), so a page with no date that covers today is left out.
 *
 * The site does not always answer GitHub's machines, so when GitHub's copy has none of its
 * catalogues, the phone reads it itself, once a day (deals.service.ts). Everything that depends on
 * its pages lives here (lescatalogues.spec.ts).
 */

export const LESCATALOGUES = 'https://www.lescatalogues.tn';

/** The store pages read, with our store key and name (same keys as prefero.ts STORES). */
export const LC_PAGES: [path: string, key: string, name: string][] = [
  ['/catalogue-aziza', 'aziza', 'Aziza'],
  ['/catalogue-magasin-general-tunisie', 'mg', 'MG'],
  ['/catalogue-monoprix-tunisie', 'monoprix', 'Monoprix'],
  ['/catalogue-geant-tunisie', 'geant', 'Géant'],
];

const MONTHS: Record<string, string> = {
  janvier: '01', fevrier: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12',
};
const MONTH = '(janvier|f[eé]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[eé]cembre)';
const SEP = '[-/._ ]';
const NUM_DATE = `(\\d{1,2})${SEP}(\\d{1,2})${SEP}(\\d{4})`;
/** du 16-12-2026 au 22-12-2026, du 14 12 2026 au 03 01 2027, du 14_12_2026-au-03_01_2027 */
const NUM_RANGE = new RegExp(`du${SEP}+${NUM_DATE}${SEP}+au${SEP}+${NUM_DATE}`, 'gi');
/** du 16 au 31 décembre 2026, du 21 octobre au 3 novembre 2026, du 1er décembre 2026 au 3 janvier 2027 */
const WORD_RANGE = new RegExp(`du\\s+(\\d{1,2})(?:er)?(?:\\s+${MONTH})?(?:\\s+(\\d{4}))?\\s+au\\s+(\\d{1,2})(?:er)?\\s+${MONTH}\\s+(\\d{4})`, 'gi');
/** jusqu'au 03 janvier 2027, jusqu'au 03-01-2027 */
const UNTIL_WORDS = new RegExp(`jusqu.?\\s*au\\s+(\\d{1,2})(?:er)?\\s+${MONTH}\\s+(\\d{4})`, 'gi');
const UNTIL_NUM = new RegExp(`jusqu.?\\s*au\\s+${NUM_DATE}`, 'gi');

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function iso(d: string, m: string, y: string): string | null {
  const key = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.getUTCDate() !== Number(d) ? null : key;
}

const month = (name: string | undefined) => (name ? MONTHS[plain(name)] : undefined);

export interface Period {
  from: string | null;
  to: string;
}

/** Every validity period written in a text. A period with only an end ("jusqu'au …") has from = null. */
export function findPeriods(text: string): Period[] {
  const found: Period[] = [];
  const add = (from: string | null, to: string | null) => {
    if (to && (!from || from <= to)) found.push({ from, to });
  };
  for (const m of text.matchAll(NUM_RANGE)) {
    const from = iso(m[1], m[2], m[3]);
    if (from) add(from, iso(m[4], m[5], m[6]));
  }
  for (const m of text.matchAll(WORD_RANGE)) {
    const toMonth = month(m[5]);
    if (!toMonth) continue;
    const to = iso(m[4], toMonth, m[6]);
    let from = iso(m[1], month(m[2]) ?? toMonth, m[3] ?? m[6]);
    // "du 28 décembre au 3 janvier 2027": the start is in the year before
    if (from && to && from > to && !m[3]) from = iso(m[1], month(m[2]) ?? toMonth, String(Number(m[6]) - 1));
    if (from) add(from, to);
  }
  for (const m of text.matchAll(UNTIL_WORDS)) {
    const mm = month(m[2]);
    if (mm) add(null, iso(m[1], mm, m[3]));
  }
  for (const m of text.matchAll(UNTIL_NUM)) add(null, iso(m[1], m[2], m[3]));
  return found;
}

/** The page's own article, without the "related posts" cards nested in it. */
function mainArticle(doc: Document): Element {
  const article = doc.querySelector('article') ?? doc.body;
  const copy = article.cloneNode(true) as Element;
  for (const nested of Array.from(copy.querySelectorAll('article'))) nested.remove();
  return copy;
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** 'Catalogue Hiver – Valable jusqu'au 03 janvier 2027' → 'Catalogue Hiver' */
function cleanTitle(title: string): string {
  return title
    .replace(/\s*[-–—:,]?\s*(offres\s+)?valables?\b.*$/i, '')
    .replace(/\s*[-–—:,]?\s*du\s+\d.*$/i, '')
    .replace(/\s*[-–—:,]?\s*jusqu.*$/i, '')
    .trim();
}

const IMAGE = /\.(jpe?g|png|webp)$/i;
const SIZE = /-(\d+)x(\d+)(?=\.(?:jpe?g|png|webp))/i;

function uploadUrl(src: string | null | undefined): URL | null {
  if (!src || src.startsWith('data:')) return null;
  try {
    const url = new URL(src, LESCATALOGUES);
    if (!/(^|\.)lescatalogues\.tn$/i.test(url.hostname) || !url.pathname.includes('/wp-content/uploads/')) return null;
    return IMAGE.test(url.pathname) ? url : null;
  } catch {
    return null;
  }
}

function largestFromSrcset(srcset: string | null): string | null {
  if (!srcset) return null;
  const parts = srcset.split(',').map((p) => p.trim().split(/\s+/)).filter((p) => p[0]);
  if (parts.length === 0) return null;
  const width = (p: string[]) => Number.parseFloat(p[1] ?? '1') || 1;
  return parts.reduce((best, p) => (width(p) > width(best) ? p : best))[0];
}

/**
 * The catalogue page pictures, in page order. The site shows each page as a link to the full
 * picture around a resized one, plus small 96x72 thumbnails: one picture per page is kept,
 * the biggest. Lazy images keep their address in data-src or srcset.
 */
export function parseLcPages(doc: Document): string[] {
  const article = mainArticle(doc);
  const pages = new Map<string, { url: string; width: number }>();
  const offer = (src: string | null | undefined) => {
    const url = uploadUrl(src);
    if (!url) return;
    const size = SIZE.exec(url.pathname);
    const width = size ? Number(size[1]) : Number.POSITIVE_INFINITY; // no size = the original picture
    const key = url.pathname.replace(SIZE, '').replace(/\.webp$/i, '');
    const known = pages.get(key);
    if (!known || width > known.width) pages.set(key, { url: url.href, width });
  };
  for (const el of Array.from(article.querySelectorAll('a[href], img'))) {
    if (el.tagName === 'A') offer(el.getAttribute('href'));
    else {
      offer(el.getAttribute('data-src'));
      offer(el.getAttribute('data-lazy-src'));
      offer(largestFromSrcset(el.getAttribute('data-srcset')));
      offer(largestFromSrcset(el.getAttribute('srcset')));
      offer(el.getAttribute('src'));
    }
  }
  // a page list is made of several pictures; a lone picture is a banner, not a catalogue
  const urls = [...pages.values()].map((p) => p.url);
  return urls.length >= 2 ? urls : [];
}

/** The catalogue on one store page, if a date on it covers today. */
export function parseLcCatalogue(doc: Document, url: string, store: [key: string, name: string], today: string): Catalogue | null {
  const article = mainArticle(doc);
  const pages = parseLcPages(doc);
  const labels = Array.from(article.querySelectorAll('img[alt], a'))
    .map((el) => el.getAttribute('alt') || text(el))
    .join('\n');
  const srcs = pages.map((p) => decodeURIComponent(new URL(p).pathname.split('/').pop() ?? '')).join('\n');
  const periods = findPeriods(`${text(article)}\n${labels}\n${srcs}`);

  const published = doc.querySelector('meta[property="article:published_time"]')?.getAttribute('content')?.slice(0, 10) ?? null;
  const current = periods
    .map((p) => ({ from: p.from ?? (published && published <= today ? published : today), to: p.to }))
    .filter((p) => p.from <= today && p.to >= today)
    .sort((a, b) => (a.to < b.to ? 1 : a.to > b.to ? -1 : 0));
  if (current.length === 0 || pages.length === 0) return null;
  const period = current[0];

  const heading = Array.from(article.querySelectorAll('h2')).find((h) => !h.querySelector('a') && text(h));
  const title = cleanTitle(text(heading)) || cleanTitle(text(article.querySelector('h1'))) || `Catalogue ${store[1]}`;
  return {
    id: `lc-${store[0]}-${period.to}`,
    store: store[0],
    store_name: store[1],
    title,
    valid_from: period.from,
    valid_to: period.to,
    days_left: diffDays(period.to, today),
    url,
    image: pages[0],
    source: 'lescatalogues.tn',
  };
}

/**
 * Reads the store pages one after the other. A page that answers with an error is skipped; when a
 * page cannot be reached at all, the reading stops there (with an error if nothing was reached).
 */
export async function fetchLcCatalogues(today: string, fetchFn: Fetch = (url, init) => fetch(url, init), signal?: AbortSignal): Promise<Catalogue[]> {
  const found: Catalogue[] = [];
  let reached = false;
  for (const [path, key, name] of LC_PAGES) {
    const url = LESCATALOGUES + path;
    try {
      const catalogue = parseLcCatalogue(await readPage(fetchFn, url, signal), url, [key, name], today);
      reached = true;
      if (catalogue) found.push(catalogue);
    } catch (err) {
      if (signal?.aborted) throw err;
      if (/HTTP \d+/.test(String(err))) {
        reached = true; // the site answered, with an error for this page: skip it
        continue;
      }
      if (!reached) throw err; // nothing answered: the site cannot be reached from here
      break;
    }
  }
  return found;
}

/** The page pictures of one lescatalogues.tn catalogue, in order. */
export async function fetchLcPages(url: string, fetchFn: Fetch = (u, init) => fetch(u, init), signal?: AbortSignal): Promise<string[]> {
  if (!/^https:\/\/(www\.)?lescatalogues\.tn\//i.test(url)) throw new Error(`not a lescatalogues.tn page: ${url}`);
  const pages = parseLcPages(await readPage(fetchFn, url.split('?')[0], signal));
  if (pages.length === 0) throw new Error(`${url}: no pages found`);
  return pages;
}
