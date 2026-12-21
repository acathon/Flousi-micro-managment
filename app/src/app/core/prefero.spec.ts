import { CATALOGUES_PAGE, DISCOUNTS_PAGE, fetchCataloguePages, fetchDeals, parseCatalogues, parseCataloguePages, parseMoney, parseProducts, readCards } from './prefero';

// Texts copied from prefero.tn on 15 Dec 2026, in the shape of its pages.
const CATALOGUES_HTML = `
<main>
  <h2>Catalogues pour Supermarchés en cours</h2>
  <div class="card">
    <img src="/logos/aziza.png" alt="Aziza">
    <a href="/catalogues/aziza/promos-de-la-semaine-du-9-decembre-au-15-decembre-822">
      <img src="/_next/image?url=%2Fc%2F822.jpg&amp;w=384" alt="catalogue Aziza du 9 décembre 2026">
      <span class="material-icons">error_outline</span><span>DERNIER JOUR</span>
      <p>Promos de la semaine du 9 décembre au 15 décembre</p>
      <span>Du 09/12/2026 au 15/12/2026</span>
    </a>
  </div>
  <div class="card">
    <a href="https://www.prefero.tn/catalogues/magasin-generale/catalogue-21-821">
      <span class="material-icons">event_busy</span><span>JUSQU'À DEMAIN</span>
      <p>Catalogue 21</p>
      <span>Du 05/12/2026</span><span>au 16/12/2026</span>
    </a>
  </div>
  <div class="card">
    <a href="/catalogues/carrefour-market/leaflet-mdd-carrefour-carrefour-market-du-2026-12-02-au-2026-12-31-818">
      <span>EN COURS</span>
      <p>Leaflet MDD Carrefour &amp; Carrefour market du 2026-12-02 au 2026-12-31</p>
      <span>Du 02/12/2026 au 31/12/2026</span>
    </a>
  </div>
  <div class="card">
    <a href="/catalogues/carrefour/catalogue-carrefour-recettes-ete-2026-du-2026-10-26-au-2027-12-31-789">
      <span>EN COURS</span>
      <div>Catalogue Carrefour Recettes été 2026 du 2026-10-26 au 2027-12-31</div>
      <span>Du 26/10/2026 au 31/12/2027</span>
    </a>
  </div>
  <!-- the same Aziza catalogue again, further down the page -->
  <a href="/catalogues/aziza/promos-de-la-semaine-du-9-decembre-au-15-decembre-822"><p>Promos</p><span>Du 09/12/2026 au 15/12/2026</span></a>
  <h2>Anciens catalogues Supermarchés</h2>
  <a href="/catalogues/aziza/promos-de-la-semaine-du-2-decembre-au-8-decembre-820">
    <p>Promos de la semaine du 2 décembre au 8 décembre</p><span>Expiré le : 08 décembre 2026</span>
  </a>
  <!-- starts tomorrow: not valid yet -->
  <a href="/catalogues/monoprix/fetes-830"><p>Fêtes</p><span>Du 16/12/2026 au 31/12/2026</span></a>
  <!-- a store we do not follow -->
  <a href="/catalogues/darty/catalogue-noel-900"><p>Catalogue Noël</p><span>Du 01/12/2026 au 31/12/2026</span></a>
  <a href="/marques-enseignes/aziza">Aziza</a>
</main>`;

const DISCOUNTS_HTML = `
<section>
  <a href="/promos/yves-rocher/catalogue-yves-rocher-parfums-cheveux-idees-cadeaux-337?productId=25572">
    <span>Remise 33 DT</span>
    <img src="https://cdn.example/25572.jpg" alt="Anti Age Global Concentré Anti-taches 14ml"><img alt="Yves Rocher">
    <h3>Anti Age Global Concentré Anti-taches 14ml</h3>
    <span>78.40 DT</span><s>112.00</s><span>DT</span>
  </a>
  <a href="/promos/yves-rocher/catalogue-yves-rocher-parfums-cheveux-idees-cadeaux-337?productId=25568">
    <span>Remise 25 DT</span><h3>Masque Protecteur Brillance</h3><span>25.50 DT</span><s>51.00</s><span>DT</span>
  </a>
  <a href="/promos/yves-rocher/catalogue-yves-rocher-parfums-cheveux-idees-cadeaux-337?productId=25553">
    <h3>Comme Une Evidence Coffret Cadeau</h3><span>190.00</span><span>DT</span>
  </a>
  <a href="https://www.prefero.tn/promos/darty/machine-a-laver-55?productId=99">
    <span>Remise 200 DT</span><img alt="Machine à laver 10 kg"><img alt="Darty">
    <h3>Machine à laver 10 kg</h3><span>1 599,000 DT</span><s>1 799,000</s><span>DT</span>
  </a>
</section>`;

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');
const TODAY = '2026-12-15';

describe('parseMoney', () => {
  it('reads prefero prices', () => {
    expect(parseMoney('78.40')).toBe(78.4);
    expect(parseMoney('112.00 DT')).toBe(112);
    expect(parseMoney('1 799,000')).toBe(1799);
    expect(parseMoney('Remise 33 DT')).toBeNull();
  });
});

describe('catalogues', () => {
  const catalogues = parseCatalogues(readCards(doc(CATALOGUES_HTML), 'catalogues'), TODAY);

  it('keeps the supermarket catalogues valid today, ending soonest first', () => {
    expect(catalogues.map((c) => [c.store, c.days_left])).toEqual([
      ['aziza', 0],
      ['mg', 1],
      ['carrefour-market', 16],
      ['carrefour', 381],
    ]);
  });

  it('cleans titles and builds links', () => {
    const [aziza, mg, market, carrefour] = catalogues;
    expect(aziza.title).toBe('Promos de la semaine du 9 décembre au 15 décembre');
    expect(aziza.id).toBe('822');
    expect(aziza.url).toBe('https://www.prefero.tn/catalogues/aziza/promos-de-la-semaine-du-9-decembre-au-15-decembre-822');
    expect(aziza.image).toBe('https://www.prefero.tn/_next/image?url=%2Fc%2F822.jpg&w=384');
    expect(mg.store_name).toBe('MG');
    expect(mg.valid_to).toBe('2026-12-16');
    expect(market.title).toBe('Leaflet MDD Carrefour & Carrefour market');
    expect(carrefour.title).toBe('Catalogue Carrefour Recettes été 2026'); // no <p>: first plain line
  });
});

describe('discounts', () => {
  const products = parseProducts(readCards(doc(DISCOUNTS_HTML), 'promos'));

  it('keeps products with a crossed-out price, biggest discount first', () => {
    expect(products.map((p) => [p.name, p.price, p.old_price, p.discount_pct])).toEqual([
      ['Masque Protecteur Brillance', 25.5, 51, 50],
      ['Anti Age Global Concentré Anti-taches 14ml', 78.4, 112, 30],
      ['Machine à laver 10 kg', 1599, 1799, 11],
    ]);
  });

  it('names the brand from the image or the link', () => {
    expect(products.map((p) => p.brand)).toEqual(['Yves Rocher', 'Yves Rocher', 'Darty']);
    expect(products[2].url).toBe('https://www.prefero.tn/promos/darty/machine-a-laver-55?productId=99');
  });
});

// How prefero's cards looked on 2026-12-15: the brand above the product, the product's full
// name only in the picture's alt text, sometimes a "- 20%" badge, the shop's logo as an image.
const BRAND_CARDS_HTML = `
<section>
  <a href="/promos/fnac/catalogue-fnac-son-casques-et-enceintes-324?productId=24924">
    <img alt="Ecouteurs avec micro SHE3555 PHILIPS"><img alt="Fnac">
    <span>PHILIPS</span><span>14.99 DT</span><s>35.00</s><span>DT</span>
  </a>
  <a href="/promos/darty/smartphones-12?productId=501">
    <img alt="SMARTPHONE SAMSUNG GALAXY A07 LIGHT VIOLET 4/128">
    <span>Samsung</span><span>379.99 DT</span><s>479.99</s><span>DT</span>
  </a>
  <a href="/promos/fnac/accessoires-325?productId=602">
    <span>- 20%</span><img alt="CEINTURE COLMI SILICONE NOIR"><img alt="Fnac">
    <span>31.20 DT</span><s>39.00</s><span>DT</span>
  </a>
  <a href="/promos/fnac/montres-326?productId=703">
    <img alt="SAMSUNG GALAXY FIT 3 GRAY"><img alt="Fnac">
    <h3>SAMSUNG GALAXY FIT 3 GRAY</h3><span>207.20 DT</span><s>259.00</s><span>DT</span>
  </a>
  <a href="/promos/fnac/casques-327?productId=811">
    <img src="https://media.prefero.tn/logos/logo_fnac.webp" alt="Fnac">
    <img src="https://media.prefero.tn/brands/fnac/products/p811.jpg" alt="CASQUE JBL TUNE 520">
    <span>JBL</span><span>99.00 DT</span><s>149.00</s><span>DT</span>
  </a>
</section>`;

describe('discounts with a brand label', () => {
  const products = parseProducts(readCards(doc(BRAND_CARDS_HTML), 'promos'));
  const byId = (id: string) => products.find((p) => p.id === id)!;

  it('takes the full product name, not the brand or the badge', () => {
    expect(byId('24924').name).toBe('Ecouteurs avec micro SHE3555 PHILIPS');
    expect(byId('501').name).toBe('SMARTPHONE SAMSUNG GALAXY A07 LIGHT VIOLET 4/128');
    expect(byId('602').name).toBe('CEINTURE COLMI SILICONE NOIR');
    expect(byId('703').name).toBe('SAMSUNG GALAXY FIT 3 GRAY');
  });

  it('says which shop sells it, with its logo when the card has one', () => {
    expect(byId('24924').shop).toBe('fnac');
    expect(byId('24924').shop_name).toBe('Fnac');
    expect(byId('501').shop_name).toBe('Darty');
    expect(byId('501').shop_logo).toBeNull();
    expect(byId('811').shop_logo).toBe('https://media.prefero.tn/logos/logo_fnac.webp');
    expect(byId('811').image).toBe('https://media.prefero.tn/brands/fnac/products/p811.jpg');
  });

  it('shows the brand when the card has one, else the shop', () => {
    expect(products.map((p) => [p.id, p.brand])).toEqual([
      ['24924', 'PHILIPS'],
      ['811', 'JBL'],
      ['501', 'Samsung'],
      ['602', 'Fnac'],
      ['703', 'Fnac'],
    ]);
  });
});

describe('fetchDeals', () => {
  const page = (body: string, status = 200) => Promise.resolve(new Response(body, { status }));

  it('reads both pages', async () => {
    const urls: string[] = [];
    const snapshot = await fetchDeals(TODAY, (url) => {
      urls.push(url);
      return page(url === CATALOGUES_PAGE ? CATALOGUES_HTML : DISCOUNTS_HTML);
    });
    expect(urls).toEqual([CATALOGUES_PAGE, DISCOUNTS_PAGE]);
    expect(snapshot.catalogues).toHaveLength(4);
    expect(snapshot.products).toHaveLength(3);
  });

  it('still shows the catalogues when the discounts page fails', async () => {
    const snapshot = await fetchDeals(TODAY, (url) => (url === CATALOGUES_PAGE ? page(CATALOGUES_HTML) : page('', 503)));
    expect(snapshot.catalogues).toHaveLength(4);
    expect(snapshot.products).toEqual([]);
  });

  it('fails when prefero is down', async () => {
    await expect(fetchDeals(TODAY, () => page('', 503))).rejects.toThrow('HTTP 503');
  });

  it('fails when the pages no longer hold any deal', async () => {
    await expect(fetchDeals(TODAY, () => page('<p>maintenance</p>'))).rejects.toThrow('nothing found');
  });
});

const CATALOGUE_HTML = `
<main>
  <img alt="Carrefour" src="https://media.prefero.tn/logos/carrefour.png">
  <img alt="Catalogue Carrefour Recettes été 2026 - Page 2" src="data:image/gif;base64,R0lGOD" data-src="https://media.prefero.tn/cat/789/p2.webp">
  <img alt="Catalogue Carrefour Recettes été 2026 - Page 1" src="https://media.prefero.tn/cat/789/p1.webp">
  <div class="ad"><img alt="Publicité" src="/ads/a.png"></div>
  <img alt="Catalogue Carrefour Recettes été 2026 - Page 3" srcset="/cat/789/p3-400.webp 400w, /cat/789/p3-1200.webp 1200w">
  <img alt="Catalogue Carrefour Recettes été 2026 - Page 1" src="https://media.prefero.tn/cat/789/p1-copy.webp">
</main>`;

describe('catalogue pages', () => {
  it('lists the page pictures in order, skipping logos, ads and placeholders', () => {
    expect(parseCataloguePages(doc(CATALOGUE_HTML))).toEqual([
      'https://media.prefero.tn/cat/789/p1.webp',
      'https://media.prefero.tn/cat/789/p2.webp',
      'https://www.prefero.tn/cat/789/p3-1200.webp',
    ]);
  });

  it('reads the catalogue without its page number and only on prefero', async () => {
    const asked: string[] = [];
    const fetchFn = async (url: string) => {
      asked.push(url);
      return new Response(CATALOGUE_HTML, { status: 200 });
    };
    const pages = await fetchCataloguePages('https://www.prefero.tn/catalogues/carrefour/recettes-789?pageId=3', fetchFn);
    expect(pages).toHaveLength(3);
    expect(asked).toEqual(['https://www.prefero.tn/catalogues/carrefour/recettes-789']);
    await expect(fetchCataloguePages('https://example.com/catalogues/x', fetchFn)).rejects.toThrow();
  });

  it('fails when the page shows no catalogue pages', async () => {
    const fetchFn = async () => new Response('<p>nothing</p>', { status: 200 });
    await expect(fetchCataloguePages('https://www.prefero.tn/catalogues/aziza/x-823', fetchFn)).rejects.toThrow();
  });
});
