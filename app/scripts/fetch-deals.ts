/**
 * Reads today's deals from every source (prefero.tn, cpromo.tn, lescatalogues.tn) and writes them
 * to a JSON file. GitHub Actions runs it several times a day (.github/workflows/deals.yml); the app
 * reads the result first and only goes to the sites itself when that copy is old or missing.
 *
 *   npm run deals -- out/deals.json
 *
 * Uses the very same code as the app (src/app/core/deal-sources.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { JSDOM } from 'jsdom';
import { fetchAllDeals } from '../src/app/core/deal-sources';

const out = process.argv[2] ?? 'deals.json';
const userAgent = 'FlousiDealsBot/1.0 (+https://github.com/acathon/Flousi-micro-managment)';

// the readers parse pages with DOMParser, which Node does not have: borrow jsdom's.
(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM('').window.DOMParser;

// "Today" in Tunisia, whatever the time zone of the machine running this.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' }).format(new Date());

try {
  const snapshot = await fetchAllDeals(today, {
    // lescatalogues.tn may not answer GitHub's machines: give up on a page after 20 s
    fetchFn: (url, init) =>
      fetch(url, {
        ...init,
        signal: init?.signal ?? AbortSignal.timeout(20_000),
        headers: { ...(init?.headers as Record<string, string>), 'User-Agent': userAgent },
      }),
  });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(snapshot, null, 1) + '\n');
  const count = (source: string) => snapshot.products.filter((p) => (p.source ?? 'prefero.tn') === source).length;
  const lines = [
    `${today}: ${snapshot.catalogues.length} catalogues, ${snapshot.products.length} discounts (prefero.tn ${count('prefero.tn')}, cpromo.tn ${count('cpromo.tn')}) · ${snapshot.source}`,
    ...snapshot.catalogues.map((c) => `${c.store_name} | ${c.title} | until ${c.valid_to} | ${c.source ?? 'prefero.tn'}`),
    ...(snapshot.errors ?? []).map((e) => `not read: ${e}`),
  ];
  console.log(lines.join('\n'));
  // shown on the GitHub run page
  console.log(`::notice title=Deals of ${today}::${lines.join('%0A')}`);
} catch (err) {
  console.log(`::error title=deals::${String(err)}`);
  process.exit(1);
}
