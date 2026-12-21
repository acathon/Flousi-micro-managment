import { inject, Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { DEALS_URL } from '../config';
import { dayKey, diffDays } from './dates';
import { I18n } from './i18n.service';
import { Catalogue, DealsSnapshot } from './models';
import { cataloguePages, fetchAllDeals, mergeCatalogues, sourcesOf } from './deal-sources';
import { fetchLcCatalogues } from './lescatalogues';
import { WidgetBridge } from './widget-bridge';

const CACHE_KEY = 'flousi-deals';
/** Catalogues read on lescatalogues.tn by the phone, once a day: { day, catalogues } */
const EXTRA_KEY = 'flousi-deals-extra';
/** Read prefero.tn again after this long (or on pull-to-refresh). Be gentle with their site. */
const MAX_AGE_MS = 3 * 3_600_000;

export type DealsStatus = 'loading' | 'ready' | 'offline' | 'error';

/**
 * Today's deals. First the copy GitHub makes several times a day (DEALS_URL); when it is missing or
 * more than 3 hours old, the phone reads the sites itself (deal-sources.ts: prefero.tn, cpromo.tn).
 * lescatalogues.tn does not always answer GitHub: when GitHub's copy has nothing from it, the phone
 * reads it apart, once a day, and adds the catalogues it has that the others miss. The last list is kept on the phone, so the deals still
 * show offline.
 */
@Injectable({ providedIn: 'root' })
export class DealsService {
  private readonly i18n = inject(I18n);
  private readonly widget = inject(WidgetBridge);

  readonly status = signal<DealsStatus>('loading');
  readonly data = signal<DealsSnapshot | null>(null);
  private running: Promise<void> | null = null;

  /** Uses the saved list while it is fresh (same day, under 3 h old), unless forced. */
  load(force = false): Promise<void> {
    this.running ??= this.run(force).finally(() => (this.running = null));
    return this.running;
  }

  private async run(force: boolean): Promise<void> {
    if (!this.data()) {
      const { value } = await Preferences.get({ key: CACHE_KEY });
      if (value) this.data.set(this.current(JSON.parse(value) as DealsSnapshot));
    }
    const saved = this.data();
    const today = dayKey(new Date());
    const age = saved ? Date.now() - new Date(saved.updated_at).getTime() : Infinity;
    if (!force && saved && dayKey(new Date(saved.updated_at)) === today && age < MAX_AGE_MS) {
      this.status.set('ready');
      this.publishWidget();
      return;
    }

    this.status.set('loading');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const snapshot = this.current(await this.withExtra(await this.fetchToday(today, controller.signal), today));
      this.data.set(snapshot);
      this.status.set('ready');
      await Preferences.set({ key: CACHE_KEY, value: JSON.stringify(snapshot) });
    } catch (err) {
      console.warn('deals not loaded', err);
      this.status.set(this.data() ? 'offline' : 'error');
    } finally {
      clearTimeout(timeout);
    }
    this.publishWidget();
  }

  /** GitHub's copy if it is from today, else the sites directly, else GitHub's older copy. */
  private async fetchToday(today: string, signal: AbortSignal): Promise<DealsSnapshot> {
    let shared: DealsSnapshot | null = null;
    try {
      const response = await fetch(DEALS_URL, { signal, cache: 'no-cache' });
      if (response.ok) {
        const json = (await response.json()) as DealsSnapshot;
        if (Array.isArray(json?.catalogues) && Array.isArray(json?.products)) shared = json;
      }
    } catch (err) {
      console.warn('shared deals not loaded', err);
    }
    // GitHub's copy is only taken while it is recent: catalogues often go up during the day
    // (Aziza's new week appears around noon), so an early-morning copy would hide them.
    if (shared && dayKey(new Date(shared.updated_at)) === today && Date.now() - new Date(shared.updated_at).getTime() < MAX_AGE_MS) {
      return shared;
    }
    try {
      return await fetchAllDeals(today, { signal, lescatalogues: false });
    } catch (err) {
      if (shared) return shared;
      throw err;
    }
  }

  /**
   * Adds lescatalogues.tn's catalogues, read at most once a day (kept on the phone). Never fails:
   * when the site cannot be read, the last catalogues read there still count while they are valid.
   */
  private async withExtra(snapshot: DealsSnapshot, today: string): Promise<DealsSnapshot> {
    if (snapshot.catalogues.some((c) => c.source === 'lescatalogues.tn')) return snapshot; // GitHub reached it
    let saved: { day: string; catalogues: Catalogue[] } | null = null;
    try {
      const { value } = await Preferences.get({ key: EXTRA_KEY });
      if (value) saved = JSON.parse(value);
    } catch {
      saved = null;
    }
    let extra = saved?.catalogues ?? [];
    if (saved?.day !== today) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20_000);
      try {
        extra = await fetchLcCatalogues(today, undefined, controller.signal);
        await Preferences.set({ key: EXTRA_KEY, value: JSON.stringify({ day: today, catalogues: extra }) });
      } catch (err) {
        console.warn('lescatalogues.tn not read', err);
      } finally {
        clearTimeout(timeout);
      }
    }
    const merged = { ...snapshot, catalogues: mergeCatalogues(snapshot.catalogues, extra.filter((c) => c.valid_to >= today)) };
    return { ...merged, source: sourcesOf(merged) };
  }

  private readonly pageCache = new Map<string, Promise<string[]>>();

  /** The page pictures of one catalogue, read from its site on the phone (kept for this session). */
  pages(url: string): Promise<string[]> {
    let pages = this.pageCache.get(url);
    if (!pages) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25_000);
      pages = cataloguePages(url, undefined, controller.signal).finally(() => clearTimeout(timeout));
      pages.catch(() => this.pageCache.delete(url));
      this.pageCache.set(url, pages);
    }
    return pages;
  }

  /** Days left counted from today; catalogues that have ended are dropped. */
  private current(snapshot: DealsSnapshot): DealsSnapshot {
    const today = dayKey(new Date());
    const catalogues = snapshot.catalogues
      .map((c) => ({ ...c, days_left: diffDays(c.valid_to, today) }))
      .filter((c) => c.days_left >= 0)
      .sort((a, b) => a.days_left - b.days_left);
    return { ...snapshot, catalogues };
  }

  badge(daysLeft: number, validTo: string): { text: string; urgent: boolean } {
    if (daysLeft <= 0) return { text: this.i18n.t('deals.lastDay'), urgent: true };
    if (daysLeft === 1) return { text: this.i18n.t('deals.tomorrow'), urgent: true };
    return { text: this.i18n.t('deals.until', { date: this.i18n.shortDate(validTo) }), urgent: false };
  }

  publishWidget(): void {
    const catalogues = this.data()?.catalogues ?? [];
    this.widget.update({
      dealsTitle: this.i18n.t('widget.deals'),
      deals: catalogues.slice(0, 3).map((c) => {
        const badge = this.badge(c.days_left, c.valid_to);
        return { store: c.store_name, title: c.title, badge: badge.text, urgent: badge.urgent, url: c.url };
      }),
      dealsMore: Math.max(0, catalogues.length - 2),
    });
  }
}
