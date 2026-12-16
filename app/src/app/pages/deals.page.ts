import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { IonContent, IonFooter, IonRefresher, IonRefresherContent } from '@ionic/angular';
import { DealsService } from '../core/deals.service';
import { I18n } from '../core/i18n.service';
import { Catalogue } from '../core/models';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

@Component({
  selector: 'app-deals',
  imports: [IonContent, IonFooter, IonRefresher, IonRefresherContent, RouterLink, TabBar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)"><ion-refresher-content /></ion-refresher>
      <div class="page">
        <header style="display: flex; flex-direction: column; gap: 2px; min-height: 48px; justify-content: center">
          <h1 style="margin: 0; font-size: 24px; font-weight: 700; letter-spacing: -0.3px">{{ i.t('deals.title') }}</h1>
          @if (updated()) {
            <span class="small muted">{{ updated() }}</span>
          }
        </header>

        <div class="segment" role="tablist" [attr.aria-label]="i.t('deals.title')">
          <button role="tab" [attr.aria-selected]="tab() === 'cat'" (click)="tab.set('cat')">{{ i.t('deals.catalogues') }}</button>
          <button role="tab" [attr.aria-selected]="tab() === 'promo'" (click)="tab.set('promo')">{{ i.t('deals.discounts') }}</button>
        </div>

        @if (deals.status() === 'offline') {
          <p class="small muted" role="status" style="margin: 0">{{ i.t('deals.offline') }}</p>
        }

        @if (deals.status() === 'error' && !deals.data()) {
          <div class="card" style="align-items: center; text-align: center">
            <p style="margin: 0" class="muted">{{ i.t('deals.unavailable') }}</p>
            <button class="btn btn-outline" style="flex: none; width: 100%" (click)="deals.load(true)">{{ i.t('deals.retry') }}</button>
          </div>
        } @else if (!deals.data()) {
          <p class="empty" role="status">{{ i.t('deals.loading') }}</p>
        } @else if (tab() === 'cat') {
          <div class="tip"><app-icon name="bulb" style="color: var(--brand-deep); margin-top: 1px" />{{ i.t('deals.tip') }}</div>
          <div class="chips scroll" role="group" [attr.aria-label]="i.t('deals.catalogues')">
            <button class="chip" [attr.aria-pressed]="filter() === null" (click)="filter.set(null)">{{ i.t('deals.all') }}</button>
            @for (s of stores(); track s) {
              <button class="chip" [attr.aria-pressed]="filter() === s" (click)="filter.set(s)">{{ s }}</button>
            }
          </div>
          @for (g of groups(); track g.store) {
            <section class="store-group" [attr.aria-label]="g.store">
              <h2 class="store-head">{{ g.store }} <span class="muted">{{ g.items.length === 1 ? i.t('deals.countOne') : i.t('deals.count', { n: g.items.length }) }}</span></h2>
              <div class="cover-grid">
                @for (c of g.items; track c.url) {
                  <a class="cover-tile" [routerLink]="['/catalogue', c.id]">
                    <span class="cover-img">
                      @if (c.image && !broken().has(c.image)) {
                        <img [src]="c.image" alt="" loading="lazy" decoding="async" (error)="hide(c.image)" />
                      } @else {
                        <span class="mark">{{ mark(c) }}</span>
                      }
                      <span class="badge" [class.urgent]="badge(c).urgent">{{ badge(c).text }}</span>
                    </span>
                    <b class="clamp-2">{{ c.title }}</b>
                  </a>
                }
              </div>
            </section>
          } @empty {
            <p class="empty">{{ i.t('deals.empty') }}</p>
          }
        } @else {
          <span class="small muted">{{ i.t('deals.sorted') }}</span>
          @for (p of deals.data()!.products; track p.id) {
            <button class="deal" (click)="open(p.url)">
              @if (p.image && !broken().has(p.image)) {
                <span class="thumb-wrap">
                  <img class="thumb" [src]="p.image" alt="" loading="lazy" (error)="hide(p.image)" />
                  <span class="off-tag num">−{{ p.discount_pct }}%</span>
                </span>
              } @else {
                <span class="mark off num">−{{ p.discount_pct }}%</span>
              }
              <span class="row-text"><b>{{ p.name }}</b><small>{{ p.brand }}</small></span>
              <span class="price">
                <span class="num strong">{{ i.money(p.price) }}</span>
                @if (p.old_price) { <s class="num">{{ i.money(p.old_price) }}</s> }
              </span>
            </button>
          } @empty {
            <p class="empty">{{ i.t('deals.empty') }}</p>
          }
        }
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="deals" /></ion-footer>
  `,
})
export class DealsPage {
  protected readonly deals = inject(DealsService);
  protected readonly i = inject(I18n);
  protected readonly tab = signal<'cat' | 'promo'>('cat');
  protected readonly filter = signal<string | null>(null);
  /** Pictures that failed to load (offline, moved): those rows show the letters or the discount instead. */
  protected readonly broken = signal<ReadonlySet<string>>(new Set());

  constructor() {
    this.deals.load();
  }

  ionViewWillEnter(): void {
    this.deals.load();
  }

  protected readonly stores = computed(() => [...new Set((this.deals.data()?.catalogues ?? []).map((c) => c.store_name))]);
  protected readonly catalogues = computed(() =>
    (this.deals.data()?.catalogues ?? []).filter((c) => this.filter() === null || c.store_name === this.filter()),
  );
  /** One section per store, in the order of its catalogue that ends soonest. */
  protected readonly groups = computed(() => {
    const groups = new Map<string, Catalogue[]>();
    for (const c of this.catalogues()) groups.set(c.store_name, [...(groups.get(c.store_name) ?? []), c]);
    return [...groups].map(([store, items]) => ({ store, items }));
  });
  protected readonly updated = computed(() => {
    const at = this.deals.data()?.updated_at;
    if (!at) return '';
    const d = new Date(at);
    const when = new Intl.DateTimeFormat(this.i.lang() === 'ar' ? 'ar-TN' : this.i.lang() === 'en' ? 'en-GB' : 'fr-TN', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(d);
    return this.i.t('deals.updated', { when });
  });

  protected badge(c: Catalogue) {
    return this.deals.badge(c.days_left, c.valid_to);
  }

  protected mark(c: Catalogue): string {
    const words = c.store_name.split(/\s+/);
    const mark = words.length > 1 ? words.map((w) => w[0]).join('') : c.store_name;
    return mark.slice(0, 2).toUpperCase();
  }

  protected hide(url: string): void {
    this.broken.update((set) => new Set(set).add(url));
  }

  protected async open(url: string): Promise<void> {
    await Browser.open({ url });
  }

  protected async refresh(event: CustomEvent): Promise<void> {
    await this.deals.load(true);
    (event.target as HTMLElement & { complete(): void }).complete();
  }
}
