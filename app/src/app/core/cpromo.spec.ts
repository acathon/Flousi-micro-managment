import { CPROMO_DEALS_PAGE, fetchCpromoDeals, parseCpromoDeals } from './cpromo';

// Cards copied from cpromo.tn/bons-plans/ on 21 Dec 2026 (one changed to have no old price).
const DEALS_HTML = `
<section class="bloc"><ul><li><a href="/bons-plans/rayapara/"><b>Rayapara</b><small>10 offres</small></a></li></ul></section>
<section class="bloc" id="offres"><div class="bp-grille">
<article class="bp-carte"><a class="bp-photo" href="/voir/ac540370b8ee/" rel="nofollow sponsored noopener" target="_blank" tabindex="-1" aria-hidden="true"><img src="/photos/81/816f55fcf8310e301758.jpg" alt="" width="300" height="300"></a><span class="bp-etiquette" aria-label="Remise de 80 %"><b>−80</b><i>%</i></span><div class="bp-corps"><a class="bp-boutique" href="/bons-plans/rayapara/">Rayapara</a><h3 class="bp-titre"><a href="/voir/ac540370b8ee/" rel="nofollow sponsored noopener" target="_blank">Eveline gel micellaire nettoyant vitamine c 200 ml</a></h3><p class="bp-prix"><b>5,800 DT</b><s>29 DT</s></p><p class="bp-pied"><span>−23 DT</span><span class="bp-voir">Voir l'offre ↗</span></p></div></article>
<article class="bp-carte"><a class="bp-photo" href="/voir/d67a683c666c/" rel="nofollow sponsored noopener" target="_blank" tabindex="-1" aria-hidden="true"><span class="bp-sans">GL</span></a><span class="bp-etiquette" aria-label="Remise de 80 %"><b>−80</b><i>%</i></span><div class="bp-corps"><a class="bp-boutique" href="/bons-plans/grande-librairie/">Grande Librairie</a><h3 class="bp-titre"><a href="/voir/d67a683c666c/" rel="nofollow sponsored noopener" target="_blank">A COURSE IN MODERN CONTROL SYSTEM</a></h3><p class="bp-prix"><b>11 DT</b><s>55 DT</s></p><p class="bp-pied"><span>−44 DT</span></p></div></article>
<article class="bp-carte"><a class="bp-photo" href="/voir/c88f5b61af5d/"><img src="/photos/65/650e3cff964906ab0ce0.jpg" alt="" loading="lazy"></a><div class="bp-corps"><a class="bp-boutique" href="/bons-plans/outlet-tunisie/">Outlet Tunisie</a><h3 class="bp-titre"><a href="/voir/c88f5b61af5d/">Antichoc UAG Monarch cuir (Iphone 12 pro max)</a></h3><p class="bp-prix"><b>1 050 DT</b><s>1 299 DT</s></p></div></article>
<article class="bp-carte"><a class="bp-photo" href="/voir/000000000001/"></a><div class="bp-corps"><a class="bp-boutique" href="/bons-plans/exist/">Exist</a><h3 class="bp-titre"><a href="/voir/000000000001/">Pull sans remise</a></h3><p class="bp-prix"><b>89 DT</b></p></div></article>
<!-- the same offer again -->
<article class="bp-carte"><div class="bp-corps"><a class="bp-boutique" href="/bons-plans/rayapara/">Rayapara</a><h3><a href="/voir/ac540370b8ee/">Eveline gel micellaire</a></h3><p class="bp-prix"><b>5,800 DT</b><s>29 DT</s></p></div></article>
</div></section>`;

const doc = (html: string) => new DOMParser().parseFromString(html, 'text/html');

describe('cpromo.tn', () => {
  it('reads the online deals with their shop, prices and picture', () => {
    const deals = parseCpromoDeals(doc(DEALS_HTML));
    expect(deals.map((d) => d.id)).toEqual(['cpromo-ac540370b8ee', 'cpromo-d67a683c666c', 'cpromo-c88f5b61af5d']);
    expect(deals[0]).toEqual({
      id: 'cpromo-ac540370b8ee',
      name: 'Eveline gel micellaire nettoyant vitamine c 200 ml',
      brand: null,
      price: 5.8,
      old_price: 29,
      discount_pct: 80,
      url: 'https://cpromo.tn/voir/ac540370b8ee/',
      image: 'https://cpromo.tn/photos/81/816f55fcf8310e301758.jpg',
      shop: 'rayapara',
      shop_name: 'Rayapara',
      shop_logo: null,
      source: 'cpromo.tn',
    });
    expect(deals[1].image).toBeNull();
    expect(deals[2]).toMatchObject({ price: 1050, old_price: 1299, discount_pct: 19, shop: 'outlet-tunisie', shop_name: 'Outlet Tunisie' });
  });

  it('stops at the limit', () => {
    expect(parseCpromoDeals(doc(DEALS_HTML), 1)).toHaveLength(1);
  });

  it('downloads the bons plans page', async () => {
    const calls: string[] = [];
    const deals = await fetchCpromoDeals(async (url) => {
      calls.push(url);
      return new Response(DEALS_HTML);
    });
    expect(calls).toEqual([CPROMO_DEALS_PAGE]);
    expect(deals).toHaveLength(3);
  });

  it('fails when the page does not answer', async () => {
    await expect(fetchCpromoDeals(async () => new Response('', { status: 503 }))).rejects.toThrow(/HTTP 503/);
  });
});
