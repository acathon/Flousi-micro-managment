import { CPROMO_DEALS_PAGE } from './cpromo';
import { cataloguePages, fetchAllDeals, mergeCatalogues, mergeProducts, sameCatalogue, sourcesOf } from './deal-sources';
import { LESCATALOGUES } from './lescatalogues';
import { Catalogue, ProductDeal } from './models';
import { CATALOGUES_PAGE, DISCOUNTS_PAGE } from './prefero';

const cat = (store: string, from: string, to: string, title: string, source?: string): Catalogue => ({
  id: `${source ?? 'p'}-${store}-${title}`,
  store,
  store_name: store === 'mg' ? 'MG' : store.charAt(0).toUpperCase() + store.slice(1),
  title,
  valid_from: from,
  valid_to: to,
  days_left: to === '2026-12-22' ? 1 : 13,
  url: `https://x/${store}`,
  source,
});

const product = (id: string, pct: number, price: number, source?: string): ProductDeal => ({ id, name: id, price, old_price: price * 2, discount_pct: pct, url: `https://x/${id}`, source });

describe('deal sources', () => {
  it('knows the same catalogue read on two sites', () => {
    const prefero = cat('aziza', '2026-12-16', '2026-12-22', 'Promos de la semaine du 16 décembre au 22 décembre');
    expect(sameCatalogue(prefero, cat('aziza', '2026-12-16', '2026-12-22', 'Catalogue Aziza', 'lescatalogues.tn'))).toBe(true);
    // MG: two catalogues ending the same day, one known only by its end
    const chauffage = cat('mg', '2026-11-20', '2027-01-03', 'flyer chauffage');
    expect(sameCatalogue(chauffage, cat('mg', '2026-11-19', '2027-01-03', 'Catalogue Hiver', 'lescatalogues.tn'))).toBe(false);
    expect(sameCatalogue(chauffage, cat('mg', '2026-11-19', '2027-01-03', 'Flyer chauffage MG', 'lescatalogues.tn'))).toBe(true);
    // the store's own name is not a shared word
    expect(sameCatalogue(cat('geant', '2026-12-01', '2027-01-03', 'Géant fêtes'), cat('geant', '2026-12-18', '2027-01-03', 'Catalogue Géant Tunis City'))).toBe(false);
    expect(sameCatalogue(chauffage, cat('aziza', '2026-11-20', '2027-01-03', 'flyer chauffage'))).toBe(false);
  });

  it('adds only what the other sites have in more', () => {
    const base = [cat('aziza', '2026-12-16', '2026-12-22', 'Promos de la semaine'), cat('monoprix', '2026-12-14', '2027-01-03', 'OC19')];
    const extra = [
      cat('aziza', '2026-12-16', '2026-12-22', 'Catalogue Aziza', 'lescatalogues.tn'),
      cat('geant', '2026-12-18', '2027-01-03', 'Catalogue Géant Tunisie', 'lescatalogues.tn'),
    ];
    expect(mergeCatalogues(base, extra).map((c) => c.store)).toEqual(['aziza', 'geant', 'monoprix']);
  });

  it('puts all discounts together, biggest first, each once', () => {
    const merged = mergeProducts([product('a', 30, 10), product('b', 10, 5)], [product('c', 80, 20, 'cpromo.tn'), product('a', 30, 10)]);
    expect(merged.map((p) => p.id)).toEqual(['c', 'a', 'b']);
    expect(sourcesOf({ source: '', catalogues: [], products: merged })).toBe('prefero.tn, cpromo.tn');
  });

  it('reads every site and still answers when one is down', async () => {
    const calls: string[] = [];
    const snapshot = await fetchAllDeals('2026-12-15', {
      fetchFn: async (url) => {
        calls.push(url);
        if (url === CATALOGUES_PAGE) return new Response('', { status: 503 }); // prefero down
        if (url === CPROMO_DEALS_PAGE)
          return new Response(`<article><a class="bp-boutique" href="/bons-plans/bestphone/">Bestphone</a>
            <h3><a href="/voir/931fa8662e8b/">Casque bluetooth P9</a></h3><p class="bp-prix"><b>20 DT</b><s>99 DT</s></p></article>`);
        throw new TypeError('Failed to fetch'); // lescatalogues.tn does not answer
      },
    });
    expect(calls).toContain(CPROMO_DEALS_PAGE);
    expect(calls).toContain(`${LESCATALOGUES}/catalogue-aziza`);
    expect(calls).not.toContain(DISCOUNTS_PAGE);
    expect(snapshot.products.map((p) => [p.name, p.shop_name])).toEqual([['Casque bluetooth P9', 'Bestphone']]);
    expect(snapshot.source).toBe('cpromo.tn');
    expect(snapshot.errors).toHaveLength(2);
  });

  it('can leave lescatalogues.tn out', async () => {
    const calls: string[] = [];
    await expect(
      fetchAllDeals('2026-12-15', {
        lescatalogues: false,
        fetchFn: async (url) => {
          calls.push(url);
          return new Response('', { status: 503 });
        },
      }),
    ).rejects.toThrow(/HTTP 503/);
    expect(calls.some((u) => u.startsWith(LESCATALOGUES))).toBe(false);
  });

  it('opens catalogue pages on the site they come from', async () => {
    await expect(cataloguePages('https://example.com/catalogues/x')).rejects.toThrow(/not a prefero catalogue/);
    const pages = await cataloguePages(`${LESCATALOGUES}/catalogue-geant-tunisie`, async () =>
      new Response(`<article><a href="${LESCATALOGUES}/wp-content/uploads/g-1.jpg">1</a><a href="${LESCATALOGUES}/wp-content/uploads/g-2.jpg">2</a></article>`),
    );
    expect(pages).toHaveLength(2);
  });
});
