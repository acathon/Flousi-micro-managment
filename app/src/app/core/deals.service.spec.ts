import { TestBed } from '@angular/core/testing';
import { DEALS_URL } from '../config';
import { DealsService } from './deals.service';
import { DealsSnapshot } from './models';
import { LESCATALOGUES } from './lescatalogues';
import { CATALOGUES_PAGE } from './prefero';

const catalogue = (store: string, validTo: string) => ({
  id: store,
  store,
  store_name: store,
  title: `Catalogue ${store}`,
  valid_from: '2026-12-01',
  valid_to: validTo,
  days_left: 99,
  url: `https://www.prefero.tn/catalogues/${store}/x-1`,
});

const shared = (updatedAt: string): DealsSnapshot => ({
  updated_at: updatedAt,
  source: 'prefero.tn',
  catalogues: [catalogue('aziza', '2026-12-14'), catalogue('monoprix', '2026-12-20')],
  products: [],
});

const PREFERO_HTML = `<a href="/catalogues/magasin-generale/catalogue-21-821"><p>Catalogue 21</p><span>Du 05/12/2026 au 16/12/2026</span></a>`;
const UP = `${LESCATALOGUES}/wp-content/uploads/2026/12`;
const GEANT_HTML = `<article><h1>Catalogue Géant Tunisie</h1><p>Offres valables jusqu'au 03 janvier 2027</p>
  <a href="${UP}/geant-catalogue-1.jpg">1</a><a href="${UP}/geant-catalogue-2.jpg">2</a></article>`;
const isLc = (url: string) => url.startsWith(LESCATALOGUES);

describe('DealsService', () => {
  let calls: string[];

  function serve(github: DealsSnapshot | null, preferoUp: boolean, lescatalogues = false): void {
    calls = [];
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url);
      if (url === DEALS_URL) return github ? new Response(JSON.stringify(github)) : new Response('', { status: 404 });
      if (lescatalogues && url === `${LESCATALOGUES}/catalogue-geant-tunisie`) return new Response(GEANT_HTML);
      if (!preferoUp) return new Response('', { status: 503 });
      return new Response(url === CATALOGUES_PAGE ? PREFERO_HTML : '<p></p>');
    });
  }

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T10:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("uses GitHub's copy when it is recent, without going to prefero.tn", async () => {
    serve(shared('2026-12-15T08:20:00Z'), true);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    expect(calls.filter((u) => !isLc(u))).toEqual([DEALS_URL]);
    expect(deals.status()).toBe('ready');
    // the Aziza catalogue ended yesterday: dropped; days left counted from today
    expect(deals.data()?.catalogues.map((c) => [c.store, c.days_left])).toEqual([['monoprix', 5]]);
  });

  it('reads prefero.tn itself when GitHub\'s copy is from this morning but over 3 hours old', async () => {
    // a store can publish a new catalogue after GitHub's morning run
    serve(shared('2026-12-15T05:20:00Z'), true);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    expect(calls).toContain(CATALOGUES_PAGE);
    expect(deals.data()?.catalogues.map((c) => c.store)).toEqual(['mg']);
  });

  it('reads prefero.tn itself when GitHub only has an old copy', async () => {
    serve(shared('2026-12-13T05:20:00Z'), true);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    expect(calls[0]).toBe(DEALS_URL);
    expect(calls).toContain(CATALOGUES_PAGE);
    expect(deals.data()?.catalogues.map((c) => c.store)).toEqual(['mg']);
  });

  it("falls back to GitHub's old copy when prefero.tn is down", async () => {
    serve(shared('2026-12-13T05:20:00Z'), false);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    expect(deals.status()).toBe('ready');
    expect(deals.data()?.catalogues.map((c) => c.store)).toEqual(['monoprix']);
  });

  it('keeps the saved list for a few hours instead of downloading again', async () => {
    serve(shared('2026-12-15T08:20:00Z'), true);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    serve(null, false);
    await deals.load();
    expect(calls).toEqual([]);
    await deals.load(true); // pull to refresh: nothing reachable, the saved list stays
    expect(deals.status()).toBe('offline');
    expect(deals.data()?.catalogues).toHaveLength(1);
  });

  it('adds the catalogues only lescatalogues.tn has, read once a day on the phone', async () => {
    serve(shared('2026-12-15T08:20:00Z'), true, true);
    const deals = TestBed.inject(DealsService);
    await deals.load();
    expect(deals.data()?.catalogues.map((c) => [c.store, c.source ?? 'prefero.tn'])).toEqual([
      ['monoprix', 'prefero.tn'],
      ['geant', 'lescatalogues.tn'],
    ]);
    expect(deals.data()?.source).toBe('prefero.tn, lescatalogues.tn');
    serve(shared('2026-12-15T08:20:00Z'), true, true);
    await deals.load(true);
    expect(calls.filter(isLc)).toEqual([]); // already read today
    expect(deals.data()?.catalogues.map((c) => c.store)).toEqual(['monoprix', 'geant']);
  });
});
