import { comparePrices, filterDeals, goalPicks, isUsualShop, saving, shopOf, shopsOf, usualShops } from './deal-picks';
import { Expense, Goal, ProductDeal } from './models';

const deal = (id: string, name: string, price: number, old: number, extra: Partial<ProductDeal> = {}): ProductDeal => ({
  id,
  name,
  brand: null,
  price,
  old_price: old,
  discount_pct: Math.round(((old - price) / old) * 100),
  url: `https://www.prefero.tn/promos/${extra.shop ?? 'fnac'}/x?productId=${id}`,
  ...extra,
});

const DEALS = [
  deal('1', 'Manette Xbox Series', 179, 229, { shop: 'fnac', shop_name: 'Fnac', shop_logo: 'https://media.prefero.tn/logos/logo_fnac.webp' }),
  deal('2', 'Console Xbox Series S', 1199, 1499, { shop: 'darty', shop_name: 'Darty' }),
  deal('3', 'Masque Brillance', 25.5, 51, { shop: 'yves-rocher' }),
  deal('4', 'Casque JBL', 99, 149, { shop: 'fnac', shop_name: 'Fnac' }),
];

describe('deal picks', () => {
  it('names the shop from the link when an older list has no shop fields', () => {
    const old = { ...DEALS[2], shop: undefined, url: 'https://www.prefero.tn/promos/yves-rocher/x?productId=3' };
    expect(shopOf(old)).toEqual({ key: 'yves-rocher', name: 'Yves Rocher', logo: null });
  });

  it('counts the saving in dinars', () => {
    expect(saving(DEALS[1])).toBe(300);
    expect(saving({ ...DEALS[1], old_price: null })).toBe(0);
  });

  it('filters by words, shop and discount, then sorts', () => {
    const all = { query: '', shop: null, minPct: 0, sort: 'pct' as const };
    expect(filterDeals(DEALS, all).map((d) => d.id)).toEqual(['3', '4', '1', '2']);
    expect(filterDeals(DEALS, { ...all, query: 'xbox' }).map((d) => d.id)).toEqual(['1', '2']);
    expect(filterDeals(DEALS, { ...all, query: 'fnac' }).map((d) => d.id)).toEqual(['4', '1']);
    expect(filterDeals(DEALS, { ...all, shop: 'darty' }).map((d) => d.id)).toEqual(['2']);
    expect(filterDeals(DEALS, { ...all, minPct: 40 }).map((d) => d.id)).toEqual(['3']);
    expect(filterDeals(DEALS, { ...all, sort: 'price' }).map((d) => d.id)).toEqual(['3', '4', '1', '2']);
    expect(filterDeals(DEALS, { ...all, sort: 'save' }).map((d) => d.id)).toEqual(['2', '4', '1', '3']);
  });

  it('lists shops with the most deals first and keeps a logo', () => {
    expect(shopsOf(DEALS).map((s) => [s.key, s.logo !== null])).toEqual([
      ['fnac', true],
      ['darty', false],
      ['yves-rocher', false],
    ]);
  });

  it('picks deals for the goals that watch words, cheapest first', () => {
    const goals = [
      { id: 'g', name: 'Xbox', kind: 'other', target: 1500, createdAt: '2026-12-01', watch: 'xbox series' },
      { id: 'h', name: 'Fini', kind: 'other', target: 10, createdAt: '2026-12-01', watch: 'casque', done: true },
    ] as Goal[];
    expect(goalPicks(goals, DEALS).map((p) => [p.goal, p.deal.id])).toEqual([
      ['Xbox', '1'],
      ['Xbox', '2'],
    ]);
  });

  it('finds the usual shops on recent expenses', () => {
    const e = (store: string, day: string) => ({ id: day + store, amount: 10, category: 'groceries', day, time: '10:00', store, source: 'receipt' }) as Expense;
    const usual = usualShops([e('Carrefour', '2026-12-20'), e('MAGASIN GENERAL', '2026-12-19'), e('Carrefour', '2026-12-18'), e('Aziza', '2026-07-01')], '2026-12-21');
    expect(usual).toEqual(['carrefour', 'mg']);
    expect(isUsualShop('Carrefour Market', usual)).toBe(true);
    expect(isUsualShop('MG', usual)).toBe(true);
    expect(isUsualShop('Aziza', usual)).toBe(false);
  });
});

describe('price comparison', () => {
  const list = [
    deal('a', 'Smartphone Samsung Galaxy A07 128 Go', 379, 479, { shop: 'darty', shop_name: 'Darty' }),
    deal('b', 'SMARTPHONE SAMSUNG GALAXY A07 128Go', 359, 449, { shop: 'fnac', shop_name: 'Fnac' }),
    deal('c', 'Smartphone Samsung Galaxy A17 256 Go', 599, 699, { shop: 'fnac', shop_name: 'Fnac' }),
    deal('d', 'Casque JBL Tune 520', 99, 149, { shop: 'fnac', shop_name: 'Fnac' }),
    deal('e', 'Casque JBL Tune 520', 95, 139, { shop: 'fnac', shop_name: 'Fnac' }),
  ];
  const checks = comparePrices(list);

  it('finds the same product in two shops and the cheaper one', () => {
    expect(checks.get('a')?.cheapest.id).toBe('b');
    expect(checks.get('b')?.cheapest.id).toBe('b');
    expect(checks.get('a')?.shops).toBe(2);
  });

  it('leaves out other models and the same shop twice', () => {
    expect(checks.has('c')).toBe(false);
    expect(checks.has('d')).toBe(false);
  });
});
