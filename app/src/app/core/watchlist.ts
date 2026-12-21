/**
 * "Ma liste": products the user wants to buy on promotion. Each day the deals are searched for
 * them and the cheapest match of each is shown (deals page, "Ma liste" tab) and sent as one
 * notification at the time the user chose.
 *
 * The notification is built on the phone by the Android side, even when the app is closed:
 * android/app/src/main/java/tn/flousi/app/alerts/DealMatcher.java does the same matching as
 * cheapestMatch() (goals.ts). Change both together.
 */

import { cheapestMatch, normalize } from './goals';
import { ProductDeal, WatchItem } from './models';
import { STORES } from './prefero';

export const MAX_ITEMS = 30;
export const MAX_WORDS_LENGTH = 40;

export interface ListMatch {
  item: WatchItem;
  deal: ProductDeal | null;
  store: string | null;
}

/** Text worth searching for: at least one word of two letters or more (as cheapestMatch needs). */
export function isSearchable(words: string): boolean {
  return normalize(words)
    .split(' ')
    .some((w) => w.length >= 2);
}

/** Already in the list, written the same way once accents and case are ignored. */
export function isListed(words: string, list: WatchItem[]): boolean {
  const key = normalize(words);
  return list.some((i) => normalize(i.words) === key);
}

/** The store of a prefero deal link: /promos/<store>/<catalogue>?productId=… */
export function storeOf(url: string): string | null {
  const slug = /\/promos\/([^/?#]+)/.exec(url)?.[1];
  if (!slug) return null;
  const known = STORES[slug];
  if (known) return known[1];
  return slug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** For each item of the list, its cheapest deal today (or null); items with a deal first. */
export function matchList(list: WatchItem[], products: ProductDeal[]): ListMatch[] {
  const rows = list.map((item) => {
    const deal = cheapestMatch(item.words, products);
    return { item, deal, store: deal ? (storeOf(deal.url) ?? deal.shop_name ?? null) : null };
  });
  return [...rows.filter((r) => r.deal), ...rows.filter((r) => !r.deal)];
}

/** Store slug → name, sent to the Android side so the notification names stores the same way. */
export function storeNames(): Record<string, string> {
  return Object.fromEntries(Object.entries(STORES).map(([slug, [, name]]) => [slug, name]));
}

/** 'HH:mm' between 00:00 and 23:59. */
export function isValidTime(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
