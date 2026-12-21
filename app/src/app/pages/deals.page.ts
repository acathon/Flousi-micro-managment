import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { IonContent, IonFooter, IonRefresher, IonRefresherContent } from '@ionic/angular';
import { comparePrices, DealSort, filterDeals, goalPicks, isUsualShop, PriceCheck, saving, Shop, shopOf, shopsOf, usualShops } from '../core/deal-picks';
import { DealsService } from '../core/deals.service';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { UiService } from '../core/ui.service';
import { Catalogue, ProductDeal } from '../core/models';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';
import { WatchList } from './watch-list';

type DealsTab = 'cat' | 'promo' | 'list';

type View = 'list' | 'grid';
const VIEW_KEY = 'flousi-deals-view';
const MIN_PCTS = [0, 20, 40];

/**
 * Bons plans: the mint band sums up the day (catalogues running, best discount, what ends soon).
 * Catalogues are grouped by store, the person's usual shops first. Discounts can be searched,
 * filtered by shop and size of discount, sorted, shown as a list or a grid, and compared across
 * shops when the same product is on sale in more than one.
 */
@Component({
  selector: 'app-deals',
  imports: [IonContent, IonFooter, IonRefresher, IonRefresherContent, NgTemplateOutlet, RouterLink, TabBar, Icon, WatchList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($event)"><ion-refresher-content /></ion-refresher>
      <div class="page">
        <div class="band">
          <header class="page-head">
            <div class="greet">
              @if (updated()) { <small>{{ updated() }}</small> }
              <h1>{{ i.t('deals.title') }}</h1>
            </div>
          </header>
          @if (deals.data(); as d) {
            <div class="band-stats">
              <div>
                <span><app-icon name="deals" [size]="16" />{{ i.t('deals.runningLabel') }}</span>
                <span class="num">{{ d.catalogues.length }}</span>
              </div>
              <i></i>
              <div>
                <span><app-icon name="trendDown" [size]="16" />{{ i.t('deals.bestLabel') }}</span>
                <span class="num out">−{{ bestPct() }} %</span>
              </div>
            </div>
            @if (endingSoon() > 0) {
              <p class="band-note"><app-icon name="flame" [size]="16" />{{ endingSoon() === 1 ? i.t('deals.endingSoonOne') : i.t('deals.endingSoon', { n: endingSoon() }) }}</p>
            }
          }
        </div>

        <div class="sheet">
          <div class="segment" role="tablist" [attr.aria-label]="i.t('deals.title')">
            <button role="tab" [attr.aria-selected]="tab() === 'cat'" (click)="tab.set('cat')">{{ i.t('deals.catalogues') }}</button>
            <button role="tab" [attr.aria-selected]="tab() === 'promo'" (click)="tab.set('promo')">{{ i.t('deals.discounts') }}</button>
            <button role="tab" [attr.aria-selected]="tab() === 'list'" (click)="tab.set('list')">{{ i.t('list.tab') }}</button>
          </div>

          @if (deals.status() === 'offline') {
            <p class="small muted" role="status" style="margin: 0">{{ i.t('deals.offline') }}</p>
          }
          @if (payWeek()) {
            <div class="tip"><app-icon name="bulb" [size]="18" /><span>{{ i.t('deals.tip') }}</span></div>
          }

          @if (tab() === 'list') {
            <app-watch-list />
          } @else if (deals.status() === 'error' && !deals.data()) {
            <div class="card" style="align-items: center; text-align: center">
              <p style="margin: 0" class="muted">{{ i.t('deals.unavailable') }}</p>
              <button class="btn btn-outline" style="flex: none; width: 100%" (click)="deals.load(true)">{{ i.t('deals.retry') }}</button>
            </div>
          } @else if (!deals.data()) {
            <p class="empty" role="status">{{ i.t('deals.loading') }}</p>
          } @else if (tab() === 'cat') {
            <div class="chips scroll" role="radiogroup" [attr.aria-label]="i.t('deals.shops')">
              <button class="chip" role="radio" [attr.aria-checked]="store() === null" (click)="store.set(null)">{{ i.t('deals.all') }}</button>
              @for (g of groups(); track g.store) {
                <button class="chip" role="radio" [attr.aria-checked]="store() === g.store" (click)="store.set(g.store)">
                  <span class="shop-logo small">{{ mark(g.store) }}</span>{{ g.store }}
                </button>
              }
            </div>
            @for (g of shownGroups(); track g.store) {
              <section class="store-group" [attr.aria-label]="g.store">
                <h2 class="store-head">
                  <span class="shop-logo">{{ mark(g.store) }}</span>
                  <span>{{ g.store }} <span class="muted">{{ g.items.length === 1 ? i.t('deals.countOne') : i.t('deals.count', { n: g.items.length }) }}</span></span>
                  @if (g.usual) { <span class="badge yours">{{ i.t('deals.yourShop') }}</span> }
                </h2>
                <div class="cover-grid">
                  @for (c of g.items; track c.url) {
                    <a class="cover-tile" [routerLink]="['/catalogue', c.id]">
                      <span class="cover-img">
                        @if (c.image && !broken().has(c.image)) {
                          <img [src]="c.image" alt="" loading="lazy" decoding="async" (error)="hide(c.image)" />
                        } @else {
                          <span class="mark">{{ mark(c.store_name) }}</span>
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
            @if (forGoals().length) {
              <section class="picks" [attr.aria-label]="i.t('deals.forGoals')">
                <h2 class="section-title"><app-icon name="target" [size]="18" />{{ i.t('deals.forGoals') }}</h2>
                <div class="pick-strip">
                  @for (p of forGoals(); track p.deal.id) {
                    <ng-container [ngTemplateOutlet]="pickTpl" [ngTemplateOutletContext]="{ $implicit: p.deal, why: i.t('deals.forGoal', { goal: p.goal }) }" />
                  }
                </div>
              </section>
            }
            @if (inYourShops().length) {
              <section class="picks" [attr.aria-label]="i.t('deals.yourShops')">
                <h2 class="section-title"><app-icon name="bag" [size]="18" />{{ i.t('deals.yourShops') }}</h2>
                <div class="pick-strip">
                  @for (p of inYourShops(); track p.id) {
                    <ng-container [ngTemplateOutlet]="pickTpl" [ngTemplateOutletContext]="{ $implicit: p, why: i.t('deals.at', { shop: shop(p).name }) }" />
                  }
                </div>
              </section>
            }

            <label class="field-box small-box search-box">
              <app-icon name="eye" [size]="18" />
              <input type="search" [value]="query()" (input)="query.set($any($event.target).value)" [attr.aria-label]="i.t('deals.search')" [placeholder]="i.t('deals.search')" />
              @if (query()) {
                <button class="row-delete" (click)="query.set('')" [attr.aria-label]="i.t('close')"><app-icon name="close" [size]="16" /></button>
              }
            </label>

            <div class="chips scroll" role="radiogroup" [attr.aria-label]="i.t('deals.shops')">
              <button class="chip" role="radio" [attr.aria-checked]="shopKey() === null" (click)="shopKey.set(null)">{{ i.t('deals.all') }}</button>
              @for (s of shops(); track s.key) {
                <button class="chip" role="radio" [attr.aria-checked]="shopKey() === s.key" (click)="shopKey.set(s.key)">
                  <ng-container [ngTemplateOutlet]="logoTpl" [ngTemplateOutletContext]="{ $implicit: s, small: true }" />{{ s.name }}
                </button>
              }
            </div>

            <div class="chips scroll" role="radiogroup" [attr.aria-label]="i.t('deals.bestLabel')">
              @for (n of minPcts; track n) {
                <button class="chip" role="radio" [attr.aria-checked]="minPct() === n" (click)="minPct.set(n)">{{ n === 0 ? i.t('deals.anyPct') : i.t('deals.minPct', { n }) }}</button>
              }
            </div>

            <div class="deal-tools">
              <span class="small muted" role="status">{{ shown().length === 1 ? i.t('deals.resultsOne') : i.t('deals.results', { n: shown().length }) }}</span>
              <select class="sort-select" [value]="sort()" (change)="sort.set($any($event.target).value)" [attr.aria-label]="i.t('deals.sortBy')">
                <option value="pct">{{ i.t('deals.sortPct') }}</option>
                <option value="price">{{ i.t('deals.sortPrice') }}</option>
                <option value="save">{{ i.t('deals.sortSave') }}</option>
              </select>
              <div class="segment view-toggle" role="radiogroup" [attr.aria-label]="i.t('deals.view')">
                <button role="radio" [attr.aria-checked]="view() === 'list'" (click)="setView('list')">{{ i.t('deals.viewList') }}</button>
                <button role="radio" [attr.aria-checked]="view() === 'grid'" (click)="setView('grid')">{{ i.t('deals.viewGrid') }}</button>
              </div>
            </div>

            @if (view() === 'grid') {
              <div class="deal-grid">
                @for (p of shown(); track p.id) {
                  <button class="deal-card" (click)="open(p.url)">
                    <span class="deal-card-img">
                      @if (p.image && !broken().has(p.image)) {
                        <img [src]="p.image" alt="" loading="lazy" (error)="hide(p.image)" />
                      } @else {
                        <span class="mark off num">−{{ p.discount_pct }}%</span>
                      }
                      <span class="off-tag num">−{{ p.discount_pct }}%</span>
                      <span class="deal-card-shop"><ng-container [ngTemplateOutlet]="logoTpl" [ngTemplateOutletContext]="{ $implicit: shop(p), small: true }" />{{ shop(p).name }}</span>
                    </span>
                    <b class="clamp-2">{{ p.name }}</b>
                    <span class="deal-card-price">
                      <span class="num strong">{{ i.money(p.price) }}</span>
                      @if (p.old_price) { <s class="num">{{ i.money(p.old_price) }}</s> }
                    </span>
                    <ng-container [ngTemplateOutlet]="compareTpl" [ngTemplateOutletContext]="{ $implicit: p }" />
                  </button>
                }
              </div>
            } @else {
              @for (p of shown(); track p.id) {
                <button class="deal" (click)="open(p.url)">
                  @if (p.image && !broken().has(p.image)) {
                    <span class="thumb-wrap">
                      <img class="thumb" [src]="p.image" alt="" loading="lazy" (error)="hide(p.image)" />
                      <span class="off-tag num">−{{ p.discount_pct }}%</span>
                    </span>
                  } @else {
                    <span class="mark off num">−{{ p.discount_pct }}%</span>
                  }
                  <span class="row-text">
                    <b>{{ p.name }}</b>
                    <small class="shop-line"><ng-container [ngTemplateOutlet]="logoTpl" [ngTemplateOutletContext]="{ $implicit: shop(p), small: true }" />{{ shop(p).name }}@if (p.brand && p.brand !== shop(p).name) { · {{ p.brand }} }</small>
                    <ng-container [ngTemplateOutlet]="compareTpl" [ngTemplateOutletContext]="{ $implicit: p }" />
                  </span>
                  <span class="price">
                    <span class="num strong">{{ i.money(p.price) }}</span>
                    @if (p.old_price) { <s class="num">{{ i.money(p.old_price) }}</s> }
                  </span>
                </button>
              }
            }
            @if (shown().length === 0) {
              <div class="empty">
                <p style="margin: 0 0 10px">{{ i.t('deals.noMatch') }}</p>
                <button class="btn btn-outline" style="flex: none; width: 100%" (click)="clearFilters()">{{ i.t('deals.clear') }}</button>
              </div>
            }
          }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="deals" /></ion-footer>

    <ng-template #logoTpl let-s let-small="small">
      <span class="shop-logo" [class.small]="small">
        @if (s.logo && !broken().has(s.logo)) {
          <img [src]="s.logo" alt="" loading="lazy" (error)="hide(s.logo)" />
        } @else {
          {{ mark(s.name) }}
        }
      </span>
    </ng-template>

    <ng-template #compareTpl let-p>
      @if (checks().get(p.id); as c) {
        @if (c.cheapest.id === p.id) {
          <small class="compare best"><app-icon name="check" [size]="13" [weight]="2.6" />{{ i.t('deals.bestPrice', { n: c.shops }) }}</small>
        } @else {
          <small class="compare">{{ i.t('deals.cheaperAt', { shop: shop(c.cheapest).name, price: i.money(c.cheapest.price) }) }}</small>
        }
      } @else if (save(p) > 0) {
        <small class="save num">{{ i.t('deals.save', { amount: i.money(save(p)) }) }}</small>
      }
    </ng-template>

    <ng-template #pickTpl let-p let-why="why">
      <button class="pick" (click)="open(p.url)">
        <span class="pick-img">
          @if (p.image && !broken().has(p.image)) {
            <img [src]="p.image" alt="" loading="lazy" (error)="hide(p.image)" />
          } @else {
            <span class="mark off num">−{{ p.discount_pct }}%</span>
          }
          <span class="off-tag num">−{{ p.discount_pct }}%</span>
        </span>
        <small class="pick-why">{{ why }}</small>
        <b class="clamp-2">{{ p.name }}</b>
        <span class="num strong">{{ i.money(p.price) }}</span>
      </button>
    </ng-template>
  `,
})
export class DealsPage {
  protected readonly deals = inject(DealsService);
  private readonly flousi = inject(FlousiStore);
  private readonly ui = inject(UiService);
  protected readonly i = inject(I18n);
  protected readonly tab = signal<DealsTab>('cat');
  protected readonly minPcts = MIN_PCTS;
  /** Pictures that failed to load (offline, moved): those show the letters or the discount instead. */
  protected readonly broken = signal<ReadonlySet<string>>(new Set());

  /** Catalogues tab: one store's name, or null for all. */
  protected readonly store = signal<string | null>(null);
  /** Discounts tab filters. */
  protected readonly query = signal('');
  protected readonly shopKey = signal<string | null>(null);
  protected readonly minPct = signal(0);
  protected readonly sort = signal<DealSort>('pct');
  protected readonly view = signal<View>(readView());

  constructor() {
    this.deals.load();
    // /deals?tab=list: from the daily notification and from the settings
    inject(ActivatedRoute)
      .queryParamMap.pipe(takeUntilDestroyed())
      .subscribe((params) => {
        const tab = params.get('tab');
        if (tab === 'cat' || tab === 'promo' || tab === 'list') this.tab.set(tab);
      });
  }

  ionViewWillEnter(): void {
    this.deals.load();
  }

  private readonly usual = computed(() => usualShops(this.flousi.data().expenses, this.flousi.today()));

  /** One section per store, the person's usual shops first, then the catalogue that ends soonest. */
  protected readonly groups = computed(() => {
    const groups = new Map<string, Catalogue[]>();
    for (const c of this.deals.data()?.catalogues ?? []) groups.set(c.store_name, [...(groups.get(c.store_name) ?? []), c]);
    const usual = this.usual();
    return [...groups]
      .map(([store, items]) => ({ store, items, usual: isUsualShop(store, usual) }))
      .sort((a, b) => Number(b.usual) - Number(a.usual));
  });
  protected readonly shownGroups = computed(() => {
    const store = this.store();
    return store ? this.groups().filter((g) => g.store === store) : this.groups();
  });

  protected readonly bestPct = computed(() => Math.max(0, ...this.products().map((p) => p.discount_pct ?? 0)));
  protected readonly endingSoon = computed(() => (this.deals.data()?.catalogues ?? []).filter((c) => c.days_left <= 1).length);

  /** The Ministry's discounts come in the last 10 days of the month, with the salary. */
  protected readonly payWeek = computed(() => {
    const now = this.flousi.now();
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return last - now.getDate() < 10;
  });

  private readonly products = computed(() => this.deals.data()?.products ?? []);
  protected readonly shops = computed(() => shopsOf(this.products()));
  protected readonly checks = computed<Map<string, PriceCheck>>(() => comparePrices(this.products()));
  protected readonly shown = computed(() =>
    filterDeals(this.products(), { query: this.query(), shop: this.shopKey(), minPct: this.minPct(), sort: this.sort() }),
  );
  protected readonly forGoals = computed(() => goalPicks(this.flousi.data().goals, this.products()));
  protected readonly inYourShops = computed(() => {
    const usual = this.usual();
    if (usual.length === 0) return [];
    return this.products()
      .filter((p) => isUsualShop(shopOf(p).name, usual))
      .slice(0, 6);
  });

  protected readonly updated = computed(() => {
    const at = this.deals.data()?.updated_at;
    if (!at) return '';
    const d = new Date(at);
    const when = new Intl.DateTimeFormat(this.i.lang() === 'ar' ? 'ar-TN' : this.i.lang() === 'en' ? 'en-GB' : 'fr-TN', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(d);
    return this.i.t('deals.updated', { when, sources: this.deals.data()?.source || 'prefero.tn' });
  });

  protected shop(p: ProductDeal): Shop {
    return shopOf(p);
  }

  protected save(p: ProductDeal): number {
    return saving(p);
  }

  protected badge(c: Catalogue) {
    return this.deals.badge(c.days_left, c.valid_to);
  }

  protected mark(name: string): string {
    const words = name.split(/\s+/).filter(Boolean);
    const mark = words.length > 1 ? words.map((w) => w[0]).join('') : name;
    return mark.slice(0, 2).toUpperCase();
  }

  protected setView(view: View): void {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* no storage: the choice lasts until the app closes */
    }
  }

  protected clearFilters(): void {
    this.query.set('');
    this.shopKey.set(null);
    this.minPct.set(0);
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
    if (this.deals.status() === 'ready') {
      this.ui.notify({
        text: this.i.t('island.deals', { n: this.products().length }),
        sub: this.i.t('island.dealsSub', { pct: this.bestPct() }),
        icon: 'deals',
        tone: 'info',
      });
    }
  }
}

function readView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
  }
}
