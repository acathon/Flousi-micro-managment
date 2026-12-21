import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Coach } from '../core/coach';
import { Companion } from '../core/companion';
import { addDays } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { Expense } from '../core/models';
import { CountUp } from '../shared/count-up';
import { CATEGORY_ICONS, GOAL_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

type Period = 'day' | 'week' | 'month';

/**
 * Home, laid out like the Figma kit's home screen: the mint band with what is left today and what
 * the month has cost, a progress pill for the month's budget, the savings card, a day / week /
 * month switch and the expenses as rows.
 */
@Component({
  selector: 'app-today',
  imports: [IonContent, IonFooter, RouterLink, TabBar, Icon, CountUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band">
          <header class="page-head kit-head">
            <div class="greet">
              <h1>{{ i.t('greet') }}</h1>
              <small>{{ i.longDate(store.today()) }}</small>
            </div>
            <a class="kit-bell" routerLink="/settings" [attr.aria-label]="i.t('nav.settings')"><app-icon name="settings" [size]="18" /></a>
          </header>

          @if (store.newCycle() && store.plan(); as plan) {
            <div class="banner" role="status">
              <span>{{ i.t('newCycle', { salary: i.money(plan.salary, 0) }) }}</span>
              <button class="round-btn icon-only" (click)="store.newCycle.set(false)" [attr.aria-label]="i.t('close')"><app-icon name="close" /></button>
            </div>
          }

          @if (store.snapshot(); as s) {
            <div class="kit-stats" [attr.aria-label]="ringLabel()">
              <div>
                <span><app-icon name="up" [size]="12" [weight]="2.4" />{{ s.leftToday < 0 ? i.t('home.overToday') : i.t('home.leftToday') }}</span>
                <span class="kit-big num"><span [appCountUp]="leftShown()" [countFormat]="whole"></span> {{ i.currency }}</span>
              </div>
              <i></i>
              <div>
                <span><app-icon name="down" [size]="12" [weight]="2.4" />{{ i.t('home.spentMonth') }}</span>
                <span class="kit-big out num">−<span [appCountUp]="s.spentCycle" [countFormat]="whole"></span></span>
              </div>
            </div>
            <div class="kit-pill" role="img" [attr.aria-label]="i.t('home.pctSpent', { pct: monthPct() })">
              <span class="kit-pill-pct num"><span [appCountUp]="monthPct()" [countFormat]="round"></span> %</span>
              <span class="kit-pill-rest" [style.width.%]="100 - pillPct()"><span class="num">{{ i.money(s.flexible, 0) }}</span></span>
            </div>
            <p class="kit-check"><span class="kit-box"><app-icon name="check" [size]="10" [weight]="3" /></span>{{ i.t('home.pctSpent', { pct: monthPct() }) }} {{ statusText() }}</p>
          }
        </div>

        @if (store.snapshot(); as s) {
          <div class="sheet kit-sheet">
            <section class="kit-card" [attr.aria-label]="i.t('today.budget')">
              <a class="kit-goal" [routerLink]="companion.main() ? '/goals' : '/goals/new'">
                <span class="kit-ring" [style.background]="goalRing()">
                  <span><app-icon [name]="goalIcon(companion.main()?.goal?.kind ?? '')" [size]="26" [weight]="1.8" /></span>
                </span>
                <small>{{ companion.main()?.goal?.name ?? i.t('home.savingsGoals') }}</small>
              </a>
              <i class="kit-vline"></i>
              <div class="kit-facts">
                <div class="kit-fact">
                  <app-icon name="coins" [size]="28" [weight]="1.6" />
                  <span><small>{{ i.t('today.budget') }}</small><b class="num" [appCountUp]="s.dailyBudget" [countFormat]="exact"></b></span>
                </div>
                <i class="kit-hline"></i>
                <div class="kit-fact">
                  <app-icon name="bag" [size]="28" [weight]="1.6" />
                  <span><small>{{ i.t('home.spentToday') }}</small><b class="num out">−<span [appCountUp]="s.spentToday" [countFormat]="exact"></span></b></span>
                </div>
              </div>
            </section>

            <div class="segment kit-switch" role="radiogroup" [attr.aria-label]="i.t('nav.expenses')">
              <button role="radio" [attr.aria-checked]="period() === 'day'" (click)="period.set('day')">{{ i.t('home.day') }}</button>
              <button role="radio" [attr.aria-checked]="period() === 'week'" (click)="period.set('week')">{{ i.t('home.week') }}</button>
              <button role="radio" [attr.aria-checked]="period() === 'month'" (click)="period.set('month')">{{ i.t('home.month') }}</button>
            </div>

            <div class="tx-rows">
              @for (e of shownExpenses(); track e.id) {
                <div class="tx-row">
                  <span [class]="'tx-icon tx-' + e.category"><app-icon [name]="iconOf(e)" [size]="24" /></span>
                  <span class="tx-main">
                    <b>{{ titleOf(e) }}</b>
                    <small class="num">{{ e.time }} - {{ i.shortDate(e.day) }}@if (e.source === 'receipt') { · {{ i.t('today.scannedTag') }} }</small>
                  </span>
                  <i class="tx-sep"></i>
                  <span class="tx-cat">{{ catOf(e) }}</span>
                  <i class="tx-sep"></i>
                  <span class="tx-amount num">−{{ i.money(e.amount) }}</span>
                </div>
              } @empty {
                <p class="empty">{{ period() === 'day' ? i.t('today.none') : i.t('home.none') }}</p>
              }
            </div>

            <div class="actions">
              <a class="btn btn-primary" routerLink="/add" [queryParams]="{ scan: 1 }"><app-icon name="scan" />{{ i.t('action.scan') }}</a>
              <a class="btn btn-outline" routerLink="/add"><app-icon name="plus" [weight]="2.2" />{{ i.t('action.add') }}</a>
            </div>

            <a class="coach-line" routerLink="/coach">
              <app-icon name="spark" [size]="18" [weight]="2.2" />
              <span>{{ coach.headline() }}</span>
              <app-icon name="chevron" [size]="16" [weight]="2.2" [flip]="true" />
            </a>
          </div>
        }
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="today" /></ion-footer>
  `,
})
export class TodayPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly coach = inject(Coach);
  protected readonly companion = inject(Companion);
  protected readonly period = signal<Period>('day');

  protected goalIcon(kind: string): IconName {
    return GOAL_ICONS[kind] ?? 'piggy';
  }

  protected readonly whole = (n: number) => this.i.money(n, 0);
  protected readonly exact = (n: number) => this.i.money(n);
  protected readonly round = (n: number) => String(Math.round(n));

  /** Whole dinars: what is left is rounded down, an overspend rounded up, so the screen never flatters. */
  protected readonly leftShown = computed(() => {
    const left = this.store.snapshot()?.leftToday ?? 0;
    return left < 0 ? Math.ceil(-left) : Math.floor(left);
  });

  /** Share of the month's spending money already spent, in whole %. */
  protected readonly monthPct = computed(() => {
    const s = this.store.snapshot();
    return s && s.flexible > 0 ? Math.round((s.spentCycle / s.flexible) * 100) : 0;
  });
  /** The dark part of the pill: at least wide enough for its label, at most the whole pill. */
  protected readonly pillPct = computed(() => Math.min(100, Math.max(18, this.monthPct())));

  /** The kit's ring: white track, blue arc for the main goal's progress. */
  protected readonly goalRing = computed(() => {
    const pct = Math.round((this.companion.main()?.progress ?? 0) * 100);
    return `conic-gradient(var(--blue) 0% ${pct}%, #ffffff ${pct}% 100%)`;
  });

  protected readonly ringLabel = computed(() => {
    const s = this.store.snapshot();
    return s ? this.i.t('today.ringLabel', { left: this.i.money(s.leftToday), budget: this.i.money(s.dailyBudget) }) : '';
  });

  protected readonly statusText = computed(() => this.i.t(`status.${this.store.snapshot()?.status ?? 'ok'}` as Key));

  /** Today, the last 7 days or the whole salary month, newest first. */
  protected readonly shownExpenses = computed(() => {
    const today = this.store.today();
    const from = this.period() === 'day' ? today : this.period() === 'week' ? addDays(today, -6) : '';
    return this.store
      .cycleExpenses()
      .filter((e) => e.day >= from && e.day <= today)
      .sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time));
  });

  protected iconOf(e: Expense): IconName {
    return CATEGORY_ICONS[e.category];
  }

  protected catOf(e: Expense): string {
    return this.i.t(`cat.${e.category}` as Key);
  }

  protected titleOf(e: Expense): string {
    return e.store || e.note || this.catOf(e);
  }
}
