import { ProductDeal } from './models';
import { Fetch, parseMoney, readPage } from './prefero';

/**
 * Reads the online deals of the week from cpromo.tn ("Bons plans en ligne": discounts of Tunisian
 * online shops, gathered by CPromo). One public page, read like a browser would.
 *
 * cpromo.tn's robots.txt allows /bons-plans/; its offer links (/voir/…) are not read, only opened
 * by the person when they tap a deal. Its supermarket catalogues are not used: they are older than
 * prefero's (checked on 21 Dec 2026, the last Aziza and MG ones had ended in November).
 *
 * Everything that depends on cpromo's page lives here and is covered by cpromo.spec.ts.
 */

export const CPROMO = 'https://cpromo.tn';
export const CPROMO_DEALS_PAGE = `${CPROMO}/bons-plans/`;

function absolute(href: string): string {
  return /^https?:\/\//i.test(href) ? href : CPROMO + (href.startsWith('/') ? '' : '/') + href;
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Deals with a crossed-out price, in the page's order (biggest discount first on cpromo). */
export function parseCpromoDeals(doc: Document, limit = 60): ProductDeal[] {
  const seen = new Set<string>();
  const result: ProductDeal[] = [];
  const cards = Array.from(doc.querySelectorAll('article')).filter((a) => a.querySelector('a[href*="/voir/"]'));
  for (const card of cards) {
    const link = card.querySelector('h3 a[href*="/voir/"]') ?? card.querySelector('a[href*="/voir/"]');
    const href = link?.getAttribute('href') ?? '';
    const code = /\/voir\/([A-Za-z0-9_-]+)/.exec(href)?.[1];
    if (!code || seen.has(code)) continue;

    const name = text(card.querySelector('h3')) || text(link);
    const prices = card.querySelector('.bp-prix') ?? card;
    const price = parseMoney(text(prices.querySelector('b, strong')));
    const oldPrice = parseMoney(text(prices.querySelector('s, del')));
    if (!name || price === null || oldPrice === null || !(oldPrice > price)) continue;

    const shopLink = card.querySelector('a[href*="/bons-plans/"]');
    const shopSlug = /\/bons-plans\/([^/?#]+)/.exec(shopLink?.getAttribute('href') ?? '')?.[1] ?? '';
    const shopName = text(shopLink) || shopSlug;
    const img = card.querySelector('img[src]')?.getAttribute('src') ?? '';

    seen.add(code);
    result.push({
      id: `cpromo-${code}`,
      name,
      brand: null,
      price,
      old_price: oldPrice,
      discount_pct: Math.round(((oldPrice - price) / oldPrice) * 100),
      url: absolute(href),
      image: img && !img.startsWith('data:') ? absolute(img) : null,
      shop: shopSlug || undefined,
      shop_name: shopName || undefined,
      shop_logo: null,
      source: 'cpromo.tn',
    });
    if (result.length >= limit) break;
  }
  return result;
}

/** Downloads cpromo's "bons plans" page and reads it. */
export async function fetchCpromoDeals(fetchFn: Fetch = (url, init) => fetch(url, init), signal?: AbortSignal): Promise<ProductDeal[]> {
  return parseCpromoDeals(await readPage(fetchFn, CPROMO_DEALS_PAGE, signal));
}
