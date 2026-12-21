import { describe, expect, it } from 'vitest';
import { ProductDeal, WatchItem } from './models';
import { isListed, isSearchable, isValidTime, matchList, storeOf } from './watchlist';

const item = (words: string): WatchItem => ({ id: words, words, addedAt: '2026-12-21' });
const deal = (
  id: string,
  name: string,
  price: number,
  store = 'aziza',
  brand: string | null = null,
): ProductDeal => ({
  id,
  name,
  brand,
  price,
  old_price: price * 1.25,
  discount_pct: 20,
  url: `https://www.prefero.tn/promos/${store}/catalogue-${store}-1?productId=${id}`,
});

describe('matchList', () => {
  const products = [
    deal('1', 'Lait Délice demi-écrémé 1L', 1.35, 'aziza'),
    deal('2', 'Lait DELICE entier 1L', 1.29, 'magasin-generale'),
    deal('3', 'Café moulu 250g', 8.9, 'monoprix', 'Bondin'),
    deal('4', 'Écouteurs SHE3555', 14.99, 'fnac', 'PHILIPS'),
  ];

  it('gives each item its cheapest deal, items with a deal first', () => {
    const rows = matchList(
      [item('huile olive'), item('lait delice'), item('cafe bondin')],
      products,
    );
    expect(rows.map((r) => [r.item.words, r.deal?.id ?? null, r.store])).toEqual([
      ['lait delice', '2', 'MG'],
      ['cafe bondin', '3', 'Monoprix'],
      ['huile olive', null, null],
    ]);
  });

  it('matches the brand and ignores accents', () => {
    expect(matchList([item('ecouteurs philips')], products)[0].deal?.id).toBe('4');
  });
});

describe('storeOf', () => {
  it('names known stores like the catalogues do', () => {
    expect(storeOf('https://www.prefero.tn/promos/carrefour-market/x?productId=1')).toBe(
      'Carrefour Market',
    );
  });

  it('spells out unknown stores from the link', () => {
    expect(storeOf('https://www.prefero.tn/promos/yves-rocher/catalogue?productId=2')).toBe(
      'Yves Rocher',
    );
  });

  it('gives nothing for other links', () => {
    expect(storeOf('https://example.com/x')).toBeNull();
  });
});

describe('list input', () => {
  it('needs a word of two letters or more', () => {
    expect(isSearchable('a ')).toBe(false);
    expect(isSearchable('  Lait ')).toBe(true);
  });

  it('spots the same product written another way', () => {
    expect(isListed('LAIT  Délice', [item('lait delice')])).toBe(true);
    expect(isListed('lait', [item('lait delice')])).toBe(false);
  });

  it('checks the time of day', () => {
    expect(isValidTime('09:30')).toBe(true);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidTime('9:30')).toBe(false);
  });
});
