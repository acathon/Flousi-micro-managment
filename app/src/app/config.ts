/**
 * Flousi works on its own: no account, no server of ours.
 * Your budget stays on the phone.
 *
 * Deals: GitHub Actions reads prefero.tn several times a day and publishes the list here
 * (.github/workflows/deals.yml, free for public repositories). The app reads this copy first,
 * and reads prefero.tn itself when the copy is missing or more than 3 hours old (see core/prefero.ts).
 */
export const DEALS_URL = 'https://raw.githubusercontent.com/acathon/Flousi-micro-managment/deals-data/deals.json';

/** Deep links used by the home-screen widgets (declared in AndroidManifest.xml). */
export const URL_SCHEME = 'flousi';
