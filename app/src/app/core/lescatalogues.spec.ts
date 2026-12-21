import { fetchLcCatalogues, fetchLcPages, findPeriods, LESCATALOGUES, LC_PAGES, parseLcCatalogue, parseLcPages } from './lescatalogues';

// In the shape of lescatalogues.tn's store pages, texts as read on 21 Dec 2026.
const UP = `${LESCATALOGUES}/wp-content/uploads/2026/12`;
const page = (body: string, published = '2026-12-18T18:14:00+00:00') => `
<html><head><meta property="article:published_time" content="${published}"></head><body>
<header><h2><a href="https://www.lescatalogues.tn">LESCATALOGUES.TN</a></h2></header>
<article>${body}
  <div class="related"><h4>Related Posts</h4>
    <article><a href="/catalogue-anouar-market"><img src="${UP}/anouar-cover.jpg" alt="Catalogue Anouar Market"></a>
      <h2><a href="/catalogue-anouar-market">Catalogue Anouar Market du 01-12-2026 au 31-12-2026</a></h2></article>
  </div>
</article>
<aside><img src="${UP}/carrefour-sousse-cover.jpg" alt="Catalogue Carrefour Mall of Sousse"></aside>
</body></html>`;

const AZIZA = page(`
  <h1>Catalogue Aziza</h1>
  <h2><strong>Catalogue Aziza</strong> Du 16-12-2026 au 22-12-2026</h2>
  <div class="gallery">
    <a href="${UP}/aziza-catalogue-1-2.jpg"><img src="${UP}/aziza-catalogue-1-2-768x1086.jpg" alt="aziza catalogue 1"></a>
    <a href="${UP}/aziza-catalogue-2-2.jpg.webp"><img data-src="${UP}/aziza-catalogue-2-2.jpg.webp" src="data:image/gif;base64,R0lGOD" alt="aziza catalogue 2"></a>
    <a href="${UP}/aziza-catalogue-3-2.jpg.webp"><img src="${UP}/aziza-catalogue-3-2-96x72.jpg.webp" alt=""></a>
  </div>
  <p><strong>Aziza</strong> est là pour répondre à tous vos besoins de courses quotidiens.</p>`);

const MG = page(
  `
  <h1>Catalogue Magasin Général Tunisie – MG Catalogue</h1>
  <h2>Catalogue Hiver – Valable jusqu’au 03 janvier 2027</h2>
  <a href="${UP}/catalogue-mg-hiver-1.jpg"><img src="${UP}/catalogue-mg-hiver-1-96x72.jpg" alt=""></a>
  <a href="${UP}/catalogue-mg-hiver-2.jpg"><img src="${UP}/catalogue-mg-hiver-2-96x72.jpg" alt=""></a>`,
  '2026-11-19T21:06:58+00:00',
);

const MONOPRIX = page(`
  <h1>Catalogue Monoprix Tunisie</h1>
  <p>Découvrez les dernières offres et promotions Monoprix, valables jusqu’au 03 janvier 2027</p>
  <a href="${UP}/Catalogue-Monoprix-OC19-du-14_12_2026-au-03_01_2027-1_page-0001.jpg"><img srcset="${UP}/Catalogue-Monoprix-OC19-du-14_12_2026-au-03_01_2027-1_page-0001-208x300.jpg 208w, ${UP}/Catalogue-Monoprix-OC19-du-14_12_2026-au-03_01_2027-1_page-0001-703x1024.jpg 703w" alt="">Catalogue Monoprix OC19 du 14 12 2026 au 03 01 2027 (1) page 0001</a>
  <a href="${UP}/Catalogue-Monoprix-OC19-du-14_12_2026-au-03_01_2027-1_page-0002.jpg">Catalogue Monoprix OC19 du 14 12 2026 au 03 01 2027 (1) page 0002</a>`);

const OLD = page(`
  <h1>Catalogue Géant Tunisie</h1>
  <p>Offres valables jusqu'au 30 novembre 2026</p>
  <a href="${UP}/geant-1.jpg">1</a><a href="${UP}/geant-2.jpg">2</a>`);

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const TODAY = '2026-12-21';

describe('lescatalogues.tn', () => {
  it('finds the periods written in many ways', () => {
    expect(findPeriods('Catalogue Aziza Du 16-12-2026 au 22-12-2026')).toEqual([{ from: '2026-12-16', to: '2026-12-22' }]);
    expect(findPeriods('OC19 du 14 12 2026 au 03 01 2027')).toEqual([{ from: '2026-12-14', to: '2027-01-03' }]);
    expect(findPeriods('Catalogue-Monoprix-OC19-du-14_12_2026-au-03_01_2027-1_page-0001.jpg')).toEqual([{ from: '2026-12-14', to: '2027-01-03' }]);
    expect(findPeriods('fête de fin d’année – du 16 au 31 decembre 2026')).toEqual([{ from: '2026-12-16', to: '2026-12-31' }]);
    expect(findPeriods('du 21 octobre au 3 novembre 2026')).toEqual([{ from: '2026-10-21', to: '2026-11-03' }]);
    expect(findPeriods('du 28 décembre au 3 janvier 2027')).toEqual([{ from: '2026-12-28', to: '2027-01-03' }]);
    expect(findPeriods('Valable jusqu’au 03 janvier 2027')).toEqual([{ from: null, to: '2027-01-03' }]);
    expect(findPeriods("jusqu'au 1er février 2027")).toEqual([{ from: null, to: '2027-02-01' }]);
    expect(findPeriods('du 31-02-2026 au 05-03-2026')).toEqual([]); // no 31 February
  });

  it('reads a store page: dated title, the page pictures, the biggest of each', () => {
    const url = `${LESCATALOGUES}/catalogue-aziza`;
    expect(parseLcCatalogue(doc(AZIZA), url, ['aziza', 'Aziza'], TODAY)).toEqual({
      id: 'lc-aziza-2026-12-22',
      store: 'aziza',
      store_name: 'Aziza',
      title: 'Catalogue Aziza',
      valid_from: '2026-12-16',
      valid_to: '2026-12-22',
      days_left: 1,
      url,
      image: `${UP}/aziza-catalogue-1-2.jpg`,
      source: 'lescatalogues.tn',
    });
    // the related posts and the side bar are not pages of the catalogue
    expect(parseLcPages(doc(AZIZA))).toEqual([`${UP}/aziza-catalogue-1-2.jpg`, `${UP}/aziza-catalogue-2-2.jpg.webp`, `${UP}/aziza-catalogue-3-2.jpg.webp`]);
  });

  it('takes the publication day as start when the page only gives an end', () => {
    const mg = parseLcCatalogue(doc(MG), `${LESCATALOGUES}/catalogue-magasin-general-tunisie`, ['mg', 'MG'], TODAY);
    expect(mg).toMatchObject({ title: 'Catalogue Hiver', valid_from: '2026-11-19', valid_to: '2027-01-03', image: `${UP}/catalogue-mg-hiver-1.jpg` });
  });

  it('reads dates from the page labels and picture names', () => {
    const monoprix = parseLcCatalogue(doc(MONOPRIX), `${LESCATALOGUES}/catalogue-monoprix-tunisie`, ['monoprix', 'Monoprix'], TODAY);
    expect(monoprix).toMatchObject({ title: 'Catalogue Monoprix Tunisie', valid_from: '2026-12-14', valid_to: '2027-01-03' });
    expect(parseLcPages(doc(MONOPRIX))).toHaveLength(2);
  });

  it('leaves out a page whose dates have passed', () => {
    expect(parseLcCatalogue(doc(OLD), `${LESCATALOGUES}/catalogue-geant-tunisie`, ['geant', 'Géant'], TODAY)).toBeNull();
  });

  it('reads the store pages one after the other and skips a page in error', async () => {
    const calls: string[] = [];
    const found = await fetchLcCatalogues(TODAY, async (url) => {
      calls.push(url);
      if (url.endsWith('/catalogue-aziza')) return new Response(AZIZA);
      if (url.endsWith('/catalogue-magasin-general-tunisie')) return new Response('', { status: 500 });
      if (url.endsWith('/catalogue-monoprix-tunisie')) return new Response(MONOPRIX);
      return new Response(OLD);
    });
    expect(calls).toEqual(LC_PAGES.map(([path]) => LESCATALOGUES + path));
    expect(found.map((c) => c.store)).toEqual(['aziza', 'monoprix']);
  });

  it('fails when the site cannot be reached at all', async () => {
    await expect(
      fetchLcCatalogues(TODAY, async () => {
        throw new TypeError('Failed to fetch');
      }),
    ).rejects.toThrow('Failed to fetch');
  });

  it('only opens its own pages for the catalogue viewer', async () => {
    await expect(fetchLcPages('https://example.com/x')).rejects.toThrow(/not a lescatalogues/);
    expect(await fetchLcPages(`${LESCATALOGUES}/catalogue-aziza?x=1`, async () => new Response(AZIZA))).toHaveLength(3);
  });
});
