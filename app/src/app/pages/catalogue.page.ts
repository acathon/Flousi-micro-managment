import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Browser } from '@capacitor/browser';
import { IonContent } from '@ionic/angular';
import { DealsService } from '../core/deals.service';
import { I18n } from '../core/i18n.service';
import { Icon } from '../shared/icon';

type PagesState = 'loading' | 'ready' | 'error';

/**
 * One catalogue as a gallery: its pages in a grid, and a full-screen viewer to flip through them.
 * The pictures load from the catalogue's site (prefero.tn, lescatalogues.tn) on the phone, like a browser
 * would; nothing is copied or stored.
 */
@Component({
  selector: 'app-catalogue',
  imports: [IonContent, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'key($event)', '(document:ionBackButton)': 'backButton($event)' },
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/deals" [attr.aria-label]="i.t('catalogue.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <div class="greet" style="min-width: 0">
            <h1 class="clamp-2" style="font-size: 20px; line-height: 25px">{{ catalogue()?.title ?? i.t('deals.title') }}</h1>
            @if (catalogue(); as c) {
              <small style="display: flex; align-items: center; gap: 8px">
                {{ c.store_name }}
                <span class="badge" [class.urgent]="badge().urgent">{{ badge().text }}</span>
                @if (pages()?.length) { <span>· {{ i.t('catalogue.pages', { n: pages()!.length }) }}</span> }
              </small>
            }
          </div>
        </header>
        </div>
        <div class="sheet kit-sheet">

        @if (!catalogue()) {
          @if (deals.data()) {
            <p class="empty">{{ i.t('catalogue.gone') }}</p>
          } @else {
            <p class="empty" role="status">{{ i.t('deals.loading') }}</p>
          }
        } @else if (state() === 'error') {
          <div class="card" style="align-items: center; text-align: center">
            <p style="margin: 0" class="muted">{{ i.t('catalogue.error') }}</p>
            <button class="btn btn-outline" style="flex: none; width: 100%" (click)="load()">{{ i.t('catalogue.retry') }}</button>
            <button class="btn" style="flex: none; width: 100%" (click)="openSite()">{{ i.t('catalogue.openSite', { site: site() }) }}</button>
          </div>
        } @else if (state() === 'loading') {
          <div class="pages-grid" role="status" [attr.aria-label]="i.t('catalogue.loading')">
            @for (n of placeholders; track n) { <span class="page-tile skeleton"></span> }
          </div>
        } @else {
          <div class="pages-grid">
            @for (src of pages(); track src; let n = $index) {
              <button class="page-tile" (click)="view.set(n)" [attr.aria-label]="i.t('catalogue.page', { n: n + 1 })">
                @if (!broken().has(src)) {
                  <img [src]="src" alt="" loading="lazy" decoding="async" (error)="hide(src)" />
                }
                <span class="page-no num">{{ n + 1 }}</span>
              </button>
            }
          </div>
          <button class="btn btn-outline" style="flex: none" (click)="openSite()">{{ i.t('catalogue.openSite', { site: site() }) }}</button>
        }
        </div>
      </div>
    </ion-content>

    @if (view() !== null && pages(); as list) {
      <div class="viewer" role="dialog" aria-modal="true" [attr.aria-label]="i.t('catalogue.page', { n: view()! + 1 })"
           (touchstart)="touchStart($event)" (touchend)="touchEnd($event)">
        <div class="viewer-bar">
          <span class="num">{{ i.t('catalogue.of', { n: view()! + 1, total: list.length }) }}</span>
          <button class="round-btn icon-only" (click)="view.set(null)" [attr.aria-label]="i.t('catalogue.close')"><app-icon name="close" [weight]="2.2" /></button>
        </div>
        <img class="viewer-img" [src]="list[view()!]" [alt]="i.t('catalogue.page', { n: view()! + 1 })" />
        <div class="viewer-nav">
          <button class="round-btn icon-only" (click)="step(-1)" [disabled]="view() === 0" [attr.aria-label]="i.t('catalogue.prev')"><app-icon name="back" [flip]="true" [weight]="2.2" /></button>
          <button class="round-btn icon-only" (click)="step(1)" [disabled]="view() === list.length - 1" [attr.aria-label]="i.t('catalogue.next')"><app-icon name="chevron" [flip]="true" [weight]="2.2" /></button>
        </div>
      </div>
    }
  `,
})
export class CataloguePage {
  protected readonly deals = inject(DealsService);
  protected readonly i = inject(I18n);
  private readonly id = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });

  protected readonly placeholders = [0, 1, 2, 3, 4, 5];
  protected readonly pages = signal<string[] | null>(null);
  protected readonly state = signal<PagesState>('loading');
  protected readonly view = signal<number | null>(null);
  protected readonly broken = signal<ReadonlySet<string>>(new Set());
  private touchX: number | null = null;
  private loadedUrl: string | null = null;

  protected readonly catalogue = computed(() => this.deals.data()?.catalogues.find((c) => c.id === this.id()) ?? null);
  /** The site the catalogue was read on, named on the "open" button. */
  protected readonly site = computed(() => {
    const url = this.catalogue()?.url;
    if (!url) return 'prefero.tn';
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return 'prefero.tn';
    }
  });
  protected readonly badge = computed(() => {
    const c = this.catalogue();
    return c ? this.deals.badge(c.days_left, c.valid_to) : { text: '', urgent: false };
  });

  constructor() {
    this.deals.load();
    effect(() => {
      const c = this.catalogue();
      if (c && c.url !== this.loadedUrl) this.load();
    });
  }

  protected async load(): Promise<void> {
    const c = this.catalogue();
    if (!c) return;
    this.loadedUrl = c.url;
    this.state.set('loading');
    try {
      this.pages.set(await this.deals.pages(c.url));
      this.state.set('ready');
    } catch (err) {
      console.warn('catalogue pages not loaded', err);
      this.state.set('error');
    }
  }

  protected hide(src: string): void {
    this.broken.update((set) => new Set(set).add(src));
  }

  /** +1 = next page. On screen, "next" sits on the reading side (right in French, left in Arabic). */
  protected step(by: number): void {
    const n = this.view();
    const total = this.pages()?.length ?? 0;
    if (n === null) return;
    this.view.set(Math.min(total - 1, Math.max(0, n + by)));
  }

  protected key(e: KeyboardEvent): void {
    if (this.view() === null) return;
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'Escape') this.view.set(null);
    else if (e.key === 'ArrowRight') this.step(rtl ? -1 : 1);
    else if (e.key === 'ArrowLeft') this.step(rtl ? 1 : -1);
  }

  /** Android back closes the viewer first, then leaves the page. */
  protected backButton(e: Event): void {
    if (this.view() === null) return;
    (e as CustomEvent<{ register(priority: number, handler: () => void): void }>).detail.register(101, () => this.view.set(null));
  }

  protected touchStart(e: TouchEvent): void {
    this.touchX = e.changedTouches[0]?.clientX ?? null;
  }

  protected touchEnd(e: TouchEvent): void {
    const start = this.touchX;
    this.touchX = null;
    const end = e.changedTouches[0]?.clientX;
    if (start === null || end === undefined || Math.abs(end - start) < 50) return;
    const rtl = document.documentElement.dir === 'rtl';
    const forward = rtl ? end > start : end < start; // swipe towards the start of the line = next page
    this.step(forward ? 1 : -1);
  }

  protected async openSite(): Promise<void> {
    const c = this.catalogue();
    if (c) await Browser.open({ url: c.url });
  }
}
