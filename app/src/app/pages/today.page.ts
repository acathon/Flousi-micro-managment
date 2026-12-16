import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Coach } from '../core/coach';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { Expense, Lang } from '../core/models';
import { CountUp } from '../shared/count-up';
import { CATEGORY_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

const NEXT_LANG: Record<Lang, Lang> = { fr: 'ar', ar: 'en', en: 'fr' };
const LANG_SHORT: Record<Lang, string> = { fr: 'FR', ar: 'ع', en: 'EN' };
const CHART_H = 64;

@Component({
  selector: 'app-today',
  imports: [IonContent, IonFooter, RouterLink, TabBar, Icon, CountUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <header class="page-head">
          <div class="greet">
            <small>{{ i.longDate(store.today()) }}</small>
            <h1>{{ i.t('greet') }}</h1>
          </div>
          <button class="round-btn" (click)="cycleLang()" [attr.aria-label]="i.t('lang.button')">{{ langShort() }}</button>
        </header>

        @if (store.newCycle() && store.plan(); as plan) {
          <div class="banner" role="status">
            <span>{{ i.t('newCycle', { salary: i.money(plan.salary, 0) }) }}</span>
            <button class="round-btn icon-only" (click)="store.newCycle.set(false)" [attr.aria-label]="i.t('close')"><app-icon name="close" /></button>
          </div>
        }

        @if (store.snapshot(); as s) {
          <section class="card hero today-card" [attr.aria-label]="i.t('today.budget')">
            <div class="ring" role="img" [attr.aria-label]="ringLabel()" [style.background]="ringBackground()">
              <div class="ring-hole">
                <span class="num" [appCountUp]="abs(s.leftToday)" [countFormat]="money"></span>
                <span>{{ s.leftToday < 0 ? i.t('today.tooMuch') : i.t('today.left') }}</span>
              </div>
            </div>
            <div class="today-facts">
              <span class="strong">{{ i.t('today.title') }}</span>
              <div class="facts">
                <span class="fact"><span><i class="dot track"></i>{{ i.t('today.spent') }}</span><span class="num">{{ i.money(s.spentToday) }}</span></span>
                <span class="fact"><span><i class="dot" style="background: var(--brand)"></i>{{ i.t('today.rest') }}</span><span class="num">{{ i.money(max0(s.leftToday)) }}</span></span>
                <span class="fact total"><span>{{ i.t('today.budget') }}</span><span class="num">{{ i.money(s.dailyBudget) }}</span></span>
              </div>
              <span [class]="'status ' + s.status">
                @if (s.status === 'ok') { <app-icon name="check" [size]="14" [weight]="2.6" /> }
                {{ statusText() }}
              </span>
            </div>
          </section>

          <section class="card" [attr.aria-label]="i.t('week.title')">
            <div class="bars-head">
              <h2>{{ i.t('week.title') }}</h2>
              <span class="legend-line"><i></i>{{ i.t('week.line', { n: i.dinars(s.baseDaily) }) }}</span>
            </div>
            <div role="img" [attr.aria-label]="weekLabel()">
              <div class="bars" [style.height.px]="chartHeight">
                <div class="budget-line" [style.bottom.px]="week().line"></div>
                @for (b of week().bars; track b.day) {
                  <div class="bar" [class]="'bar ' + b.cls" [style.width.px]="26" [style.height.px]="b.h"></div>
                }
              </div>
              <div class="bar-labels" style="margin-top: 6px">
                @for (b of week().bars; track b.day) {
                  <span [class.today]="b.cls === 'today'">{{ b.label }}</span>
                }
              </div>
            </div>
            <span class="small" style="display: inline-flex; align-items: center; gap: 6px; color: var(--ink-2)">
              @if (s.daysCounted > 0) {
                <app-icon name="check" [size]="15" [weight]="2.6" style="color: var(--ok)" />
                <span><strong>{{ i.t('week.under', { a: s.daysUnder, b: s.daysCounted }) }}</strong> {{ i.t('week.underTail') }}</span>
              } @else {
                {{ i.t('week.first') }}
              }
            </span>
          </section>

          <section class="card" [attr.aria-label]="i.t('salary.title')">
            <div class="card-row">
              <h2>{{ i.t('salary.title') }} · <span class="num">{{ i.money(store.plan()!.salary, 0) }}</span> {{ i.currency }}</h2>
              <span class="small muted">{{ s.daysLeft === 1 ? i.t('salary.payTomorrow') : i.t('salary.payIn', { n: s.daysLeft }) }}</span>
            </div>
            <div class="split" role="img" [attr.aria-label]="splitLabel()">
              <div [style.width.%]="splitPct().savings" style="background: var(--blue)"></div>
              <div [style.width.%]="splitPct().bills" style="background: var(--lavender)"></div>
              <div [style.width.%]="splitPct().spent" style="background: var(--ink)"></div>
              <div style="background: var(--peach)"></div>
            </div>
            <div class="split-legend">
              <span><i class="dot" style="background: var(--blue)"></i><span class="label">{{ i.t('salary.savings') }}</span><span class="num">{{ i.dinars(s.split.savings) }}</span></span>
              <span><i class="dot" style="background: var(--lavender)"></i><span class="label">{{ i.t('salary.bills') }}</span><span class="num">{{ i.dinars(s.split.bills) }}</span></span>
              <span><i class="dot" style="background: var(--ink)"></i><span class="label">{{ i.t('salary.spent') }}</span><span class="num">{{ i.dinars(s.split.spent) }}</span></span>
              <span><i class="dot" style="background: var(--peach);"></i><span class="label strong" style="color: var(--ink)">{{ i.t('salary.left') }}</span><span class="num good" style="font-weight: 700">{{ i.dinars(s.split.left) }}</span></span>
            </div>
            <p class="divided">{{ paceText() }}</p>
          </section>

          <a class="card coach-teaser" routerLink="/coach">
            <span class="coach-badge"><app-icon name="spark" [size]="22" [weight]="2.2" /></span>
            <span style="flex: 1; min-width: 0">
              <b>{{ i.t('coach.teaser') }}</b>
              <small>{{ coach.headline() }}</small>
            </span>
            <app-icon name="chevron" [size]="18" [weight]="2.2" [flip]="true" style="color: var(--soft)" />
          </a>

          <div class="actions">
            <a class="btn btn-primary" routerLink="/add" [queryParams]="{ scan: 1 }"><app-icon name="scan" />{{ i.t('action.scan') }}</a>
            <a class="btn btn-outline" routerLink="/add"><app-icon name="plus" [weight]="2.2" />{{ i.t('action.add') }}</a>
          </div>

          <div class="rows">
            <h2 class="section-title">{{ todayTitle() }}</h2>
            @for (e of store.todayExpenses(); track e.id) {
              <div class="row">
                <span [class]="'row-icon cat-' + e.category"><app-icon [name]="iconOf(e)" /></span>
                <span class="row-text">
                  <b>{{ titleOf(e) }}</b>
                  <small><span class="num">{{ e.time }}</span>@if (e.source === 'receipt') { · {{ i.t('today.scannedTag') }} }</small>
                </span>
                <span class="row-amount num">−{{ i.money(e.amount) }}</span>
              </div>
            }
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
  protected readonly chartHeight = CHART_H;
  protected readonly money = (n: number) => this.i.money(n);
  protected readonly abs = Math.abs;
  protected readonly max0 = (n: number) => Math.max(0, n);

  protected readonly langShort = computed(() => LANG_SHORT[this.i.lang()]);

  protected readonly ringBackground = computed(() => {
    const s = this.store.snapshot();
    if (!s) return '';
    if (s.leftToday < 0) return 'conic-gradient(var(--over-strong) 0deg 360deg)';
    const pct = s.dailyBudget > 0 ? (s.leftToday / s.dailyBudget) * 100 : 0;
    return `conic-gradient(var(--brand) 0% ${pct}%, rgba(255, 255, 255, 0.12) ${pct}% 100%)`;
  });

  protected readonly ringLabel = computed(() => {
    const s = this.store.snapshot();
    return s ? this.i.t('today.ringLabel', { left: this.i.money(s.leftToday), budget: this.i.money(s.dailyBudget) }) : '';
  });

  protected readonly statusText = computed(() => this.i.t(`status.${this.store.snapshot()?.status ?? 'ok'}` as Key));

  protected readonly week = computed(() => {
    const s = this.store.snapshot()!;
    const max = Math.max(s.baseDaily * 1.25, ...s.last7.map((d) => d.amount));
    return {
      line: Math.round((s.baseDaily / max) * CHART_H),
      bars: s.last7.map((d) => ({
        day: d.day,
        h: Math.max(6, Math.round((d.amount / max) * CHART_H)),
        cls: d.isToday ? 'today' : d.outside ? 'outside' : d.over ? 'over' : '',
        label: d.isToday ? this.i.t('week.today') : this.i.weekday(d.day),
      })),
    };
  });

  protected readonly weekLabel = computed(() => {
    const s = this.store.snapshot()!;
    return `${this.i.t('week.title')}: ` + s.last7.map((d) => `${this.i.weekday(d.day)} ${this.i.dinars(d.amount)}`).join(', ');
  });

  protected readonly splitPct = computed(() => {
    const s = this.store.snapshot()!;
    const salary = this.store.plan()!.salary || 1;
    const pct = (n: number) => Math.max(0, (n / salary) * 100);
    return { savings: pct(s.split.savings), bills: pct(s.split.bills), spent: Math.min(pct(s.split.spent), 100 - pct(s.split.savings) - pct(s.split.bills)) };
  });

  protected readonly splitLabel = computed(() => {
    const s = this.store.snapshot()!;
    const i = this.i;
    return `${i.t('salary.savings')} ${i.dinars(s.split.savings)}, ${i.t('salary.bills')} ${i.dinars(s.split.bills)}, ${i.t('salary.spent')} ${i.dinars(s.split.spent)}, ${i.t('salary.left')} ${i.dinars(s.split.left)}`;
  });

  protected readonly paceText = computed(() => {
    const p = this.store.snapshot()!.projection;
    return p >= 0 ? this.i.t('pace.good', { n: '+' + this.i.dinars(p) }) : this.i.t('pace.bad', { n: this.i.dinars(-p) });
  });

  protected readonly todayTitle = computed(() => {
    const n = this.store.todayExpenses().length;
    return n === 0 ? this.i.t('today.none') : n === 1 ? this.i.t('today.countOne') : this.i.t('today.count', { n });
  });

  protected iconOf(e: Expense): IconName {
    return CATEGORY_ICONS[e.category];
  }

  protected titleOf(e: Expense): string {
    const cat = this.i.t(`cat.${e.category}` as Key);
    return e.store ? `${e.store} · ${cat}` : e.note ? `${cat} · ${e.note}` : cat;
  }

  protected cycleLang(): void {
    this.store.setLang(NEXT_LANG[this.i.lang()]);
  }
}
