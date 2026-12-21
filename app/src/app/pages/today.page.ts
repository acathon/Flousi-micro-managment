import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Coach } from '../core/coach';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { Expense } from '../core/models';
import { CountUp } from '../shared/count-up';
import { CATEGORY_ICONS, GOAL_ICONS, Icon, IconName } from '../shared/icon';
import { Companion } from '../core/companion';
import { TabBar } from '../shared/tab-bar';


/** Today answers one question: how much can I still spend today? The month lives on its own screen. */
@Component({
  selector: 'app-today',
  imports: [IonContent, IonFooter, RouterLink, TabBar, Icon, CountUp],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band">
        <header class="page-head">
          <div class="greet">
            <small>{{ i.longDate(store.today()) }}</small>
            <h1>{{ i.t('greet') }}</h1>
          </div>
          <a class="round-btn icon-only" routerLink="/settings" [attr.aria-label]="i.t('nav.settings')"><app-icon name="settings" /></a>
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
                <span class="num" [appCountUp]="leftShown()" [countFormat]="whole"></span>
                <span>{{ s.leftToday < 0 ? i.t('today.tooMuch') : i.t('today.left') }}</span>
              </div>
            </div>
            <div class="today-facts">
              <span class="muted" style="font-size: 14px">{{ i.t('today.budget') }}</span>
              <span style="display: flex; align-items: baseline; gap: 6px">
                <span class="num" style="font-size: 28px; font-weight: 700; letter-spacing: -0.5px">{{ i.dinars(s.dailyBudget) }}</span>
                <span class="strong">{{ i.currency }}</span>
              </span>
              <span [class]="'status ' + s.status">
                @if (s.status === 'ok') { <app-icon name="check" [size]="14" [weight]="2.6" /> }
                {{ statusText() }}
              </span>
            </div>
          </section>
        }
        </div>

        @if (store.snapshot(); as s) {
          <div class="sheet">
          <div class="actions">
            <a class="btn btn-primary" routerLink="/add" [queryParams]="{ scan: 1 }"><app-icon name="scan" />{{ i.t('action.scan') }}</a>
            <a class="btn btn-outline" routerLink="/add"><app-icon name="plus" [weight]="2.2" />{{ i.t('action.add') }}</a>
          </div>

          <div class="rows">
            <h2 class="section-title" style="display: flex; justify-content: space-between; gap: 8px">
              <span>{{ todayTitle() }}</span>
              @if (s.spentToday > 0) { <span class="num muted">−{{ i.money(s.spentToday) }}</span> }
            </h2>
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

          <a class="coach-line" routerLink="/coach">
            <app-icon name="spark" [size]="18" [weight]="2.2" />
            <span>{{ coach.headline() }}</span>
            <app-icon name="chevron" [size]="16" [weight]="2.2" [flip]="true" />
          </a>

          @if (companion.main(); as g) {
            <a class="goal-line" routerLink="/goals">
              <span class="row-icon goal-ico"><app-icon [name]="goalIcon(g.goal.kind)" /></span>
              <span class="row-text">
                <b>{{ g.goal.name }}</b>
                <small>{{ g.plan?.eta ? i.t('goal.readyIn', { date: i.monthYear(g.plan!.eta!) }) : i.t('goal.noEta') }}</small>
                <span class="progress" role="img" [attr.aria-label]="i.t('goal.progressLabel', { pct: pct(g.progress) })"><i [style.width.%]="g.progress * 100"></i></span>
              </span>
              <span class="num strong">{{ pct(g.progress) }} %</span>
            </a>
          } @else {
            <a class="goal-line empty-goal" routerLink="/goals/new">
              <span class="row-icon goal-ico"><app-icon name="target" /></span>
              <span class="row-text"><b>{{ i.t('goal.firstTitle') }}</b><small>{{ i.t('goal.firstText') }}</small></span>
              <app-icon name="chevron" [size]="16" [weight]="2.2" [flip]="true" />
            </a>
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
  protected readonly companion = inject(Companion);

  protected goalIcon(kind: string): IconName {
    return GOAL_ICONS[kind] ?? 'target';
  }

  protected pct(p: number): number {
    return Math.floor(p * 100);
  }
  protected readonly whole = (n: number) => this.i.money(n, 0);

  /** Whole dinars: what is left is rounded down, an overspend rounded up, so the screen never flatters. */
  protected readonly leftShown = computed(() => {
    const left = this.store.snapshot()?.leftToday ?? 0;
    return left < 0 ? Math.ceil(-left) : Math.floor(left);
  });

  protected readonly ringBackground = computed(() => {
    const s = this.store.snapshot();
    if (!s) return '';
    if (s.leftToday < 0) return 'conic-gradient(var(--over-strong) 0deg 360deg)';
    const pct = s.dailyBudget > 0 ? (s.leftToday / s.dailyBudget) * 100 : 0;
    return `conic-gradient(var(--blue) 0% ${pct}%, rgba(255, 255, 255, 0.55) ${pct}% 100%)`;
  });

  protected readonly ringLabel = computed(() => {
    const s = this.store.snapshot();
    return s ? this.i.t('today.ringLabel', { left: this.i.money(s.leftToday), budget: this.i.money(s.dailyBudget) }) : '';
  });

  protected readonly statusText = computed(() => this.i.t(`status.${this.store.snapshot()?.status ?? 'ok'}` as Key));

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
}
