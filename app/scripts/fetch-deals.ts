/**
 * Reads today's deals from prefero.tn and writes them to a JSON file.
 * GitHub Actions runs it twice a day (.github/workflows/deals.yml); the app reads
 * the result first and only goes to prefero.tn itself when that copy is old or missing.
 *
 *   npm run deals -- out/deals.json
 *
 * Uses the very same code as the app (src/app/core/prefero.ts).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { JSDOM } from 'jsdom';
import { fetchDeals } from '../src/app/core/prefero';

const out = process.argv[2] ?? 'deals.json';
const userAgent = 'FlousiDealsBot/1.0 (+https://github.com/acathon/Flousi-micro-managment)';

// prefero.ts reads pages with DOMParser, which Node does not have: borrow jsdom's.
(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM('').window.DOMParser;

// "Today" in Tunisia, whatever the time zone of the machine running this.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Tunis' }).format(new Date());

try {
  const snapshot = await fetchDeals(today, (url, init) =>
    fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), 'User-Agent': userAgent } }),
  );
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(snapshot, null, 1) + '\n');
  const lines = [
    `${today}: ${snapshot.catalogues.length} catalogues, ${snapshot.products.length} discounts`,
    ...snapshot.catalogues.map((c) => `${c.store_name} | ${c.title} | until ${c.valid_to}`),
  ];
  console.log(lines.join('\n'));
  // shown on the GitHub run page
  console.log(`::notice title=Deals of ${today}::${lines.join('%0A')}`);
} catch (err) {
  console.log(`::error title=prefero.tn::${String(err)}`);
  process.exit(1);
}
