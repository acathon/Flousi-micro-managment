import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { IonContent, IonFooter, ToastController } from '@ionic/angular';
import { addDays, diffDays } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { CategoryId, CATEGORY_COLORS, Expense } from '../core/models';
import { CATEGORY_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

const CHART_H = 92;

/** The month: where the salary goes, day by day and by category, then every expense. */
@Component({
  selector: 'app-expenses',
  imports: [IonContent, IonFooter, TabBar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <header class="page-head">
          <h1>{{ i.t('exp.title') }}</h1>
          @if (store.plan(); as plan) {
            <span class="round-btn" style="cursor: default">{{ i.shortDate(plan.cycleStart) }} – {{ i.shortDate(plan.nextPayday) }}</span>
          }
        </header>

        @if (store.snapshot(); as s) {
          <section class="card" [attr.aria-label]="i.t('salary.title')">
            <div class="card-row">
              <h2>{{ i.t('salary.title') }} · <span class="num">{{ i.money(store.plan()!.salary, 0) }}</span> {{ i.currency }}</h2>
              <span class="small muted">{{ s.daysLeft === 1 ? i.t('salary.payTomorrow') : i.t('salary.payIn', { n: s.daysLeft }) }}</span>
            </div>
            <div class="split" role="img" [attr.aria-label]="splitLabel()">
              <div [style.width.%]="splitPct().savings" style="background: var(--blue)"></div>
              <div [style.width.%]="splitPct().bills" style="background: var(--lavender)"></div>
              <div [style.width.%]="splitPct().spent" style="background: var(--brand)"></div>
              <div style="background: var(--track)"></div>
            </div>
            <div class="split-legend">
              <span><i class="dot" style="background: var(--blue)"></i><span class="label">{{ i.t('salary.savings') }}</span><span class="num">{{ whole(s.split.savings) }}</span></span>
              <span><i class="dot" style="background: var(--lavender)"></i><span class="label">{{ i.t('salary.bills') }}</span><span class="num">{{ whole(s.split.bills) }}</span></span>
              <span><i class="dot" style="background: var(--brand)"></i><span class="label">{{ i.t('salary.spent') }}</span><span class="num">{{ whole(s.split.spent) }}</span></span>
              <span><i class="dot" style="background: var(--track); box-shadow: inset 0 0 0 1px var(--border)"></i><span class="label strong" style="color: var(--ink)">{{ i.t('salary.left') }}</span><span class="num" style="font-weight: 700">{{ i.dinars(s.split.left) }}</span></span>
            </div>
            <p class="divided">{{ paceText() }}</p>
          </section>

          <section class="card" [attr.aria-label]="i.t('exp.chartLabel')">
            <h2>{{ i.t('exp.daily') }}</h2>
            <div role="img" [attr.aria-label]="i.t('exp.chartLabel')">
              <div class="bars month-bars" [style.height.px]="chartHeight" style="padding: 0; gap: 2px">
                <div class="budget-line" [style.bottom.px]="month().line"></div>
                @for (b of month().bars; track b.day) {
                  <div [class]="'bar ' + b.cls" [style.height.px]="b.h" style="flex: 1; max-width: 12px"></div>
                }
              </div>
            </div>
            <div class="card-row tiny muted">
              <span>{{ i.shortDate(store.plan()!.cycleStart) }}</span><span>{{ i.t('week.today') }}</span>
            </div>
            <div style="display: flex; gap: 14px; flex-wrap: wrap" class="tiny">
              <span class="legend-line"><i class="dot" style="background: var(--under)"></i>{{ i.t('exp.under') }}</span>
              <span class="legend-line"><i class="dot" style="background: var(--over-strong)"></i>{{ i.t('exp.above') }}</span>
              <span class="legend-line"><i></i>{{ i.t('exp.perDay', { n: i.dinars(s.baseDaily) }) }}</span>
            </div>
          </section>

          @if (s.byCategory.length) {
            <section class="card" style="gap: 12px" [attr.aria-label]="i.t('exp.byCategory')">
              <h2>{{ i.t('exp.byCategory') }}</h2>
              <div class="cat-bars">
                @for (c of s.byCategory; track c.id) {
                  <div class="cat-bar">
                    <span class="cat-name"><span [class]="'row-icon small cat-' + c.id"><app-icon [name]="icons[c.id]" [size]="16" /></span>{{ i.t(catKey(c.id)) }}</span>
                    <span class="num cat-amount">{{ whole(c.amount) }} <small class="muted">{{ pct(c.share) }}</small></span>
                    <span class="cat-track"><i [style.width.%]="c.share * 100" [style.background]="colors[c.id]"></i></span>
                  </div>
                }
              </div>
            </section>
          }

          <section class="rows" [attr.aria-label]="i.t('exp.list')">
            <h2 class="section-title" style="margin-top: 4px">{{ i.t('exp.list') }}</h2>
            @for (g of groups(); track g.day) {
              <h3 class="day-title">{{ g.label }} · <span class="num">{{ whole(g.total) }} {{ i.currency }}</span></h3>
              @for (e of g.items; track e.id) {
                <div class="row">
                  <span [class]="'row-icon cat-' + e.category"><app-icon [name]="iconOf(e)" /></span>
                  <span class="row-text">
                    <b>{{ titleOf(e) }}</b>
                    <small><span class="num">{{ e.time }}</span>@if (e.source === 'receipt') { · {{ i.t('today.scannedTag') }} }</small>
                  </span>
                  <span class="row-amount num">−{{ i.money(e.amount) }}</span>
                  <button class="row-delete" [attr.aria-label]="i.t('exp.delete', { what: titleOf(e) })" (click)="remove(e)"><app-icon name="trash" [size]="18" /></button>
                </div>
              }
            } @empty {
              <p class="empty">{{ i.t('exp.empty') }}</p>
            }
          </section>
        }
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="expenses" /></ion-footer>
  `,
})
export class ExpensesPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  private readonly toasts = inject(ToastController);
  protected readonly colors = CATEGORY_COLORS;
  protected readonly chartHeight = CHART_H;
  protected readonly icons = CATEGORY_ICONS;
  /** Totals in whole dinars, rounded to the nearest; single expenses keep their millimes. */
  protected readonly whole = (n: number) => this.i.money(Math.round(n), 0);

  protected readonly month = computed(() => {
    const s = this.store.snapshot()!;
    const plan = this.store.plan()!;
    const days = Math.min(diffDays(this.store.today(), plan.cycleStart) + 1, s.daysTotal);
    const perDay = new Map<string, number>();
    for (const e of this.store.cycleExpenses()) perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.amount);
    const list = Array.from({ length: Math.max(1, days) }, (_, n) => {
      const day = addDays(plan.cycleStart, n);
      return { day, amount: perDay.get(day) ?? 0, isToday: day === this.store.today() };
    });
    const max = Math.max(s.baseDaily * 1.25, ...list.map((d) => d.amount));
    return {
      line: Math.round((s.baseDaily / max) * CHART_H),
      bars: list.map((d) => ({
        day: d.day,
        h: Math.max(6, Math.round((d.amount / max) * CHART_H)),
        cls: d.isToday ? 'today' : d.amount > s.baseDaily ? 'over' : '',
      })),
    };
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
    return `${i.t('salary.savings')} ${this.whole(s.split.savings)}, ${i.t('salary.bills')} ${this.whole(s.split.bills)}, ${i.t('salary.spent')} ${this.whole(s.split.spent)}, ${i.t('salary.left')} ${i.dinars(s.split.left)}`;
  });

  protected readonly paceText = computed(() => {
    const p = this.store.snapshot()!.projection;
    return p >= 0 ? this.i.t('pace.good', { n: '+' + this.i.dinars(p) }) : this.i.t('pace.bad', { n: this.i.dinars(-p) });
  });

  protected readonly groups = computed(() => {
    const today = this.store.today();
    const byDay = new Map<string, Expense[]>();
    for (const e of this.store.cycleExpenses()) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
    return [...byDay.entries()].map(([day, items]) => ({
      day,
      label: this.i.relativeDay(day, today),
      total: items.reduce((s, e) => s + e.amount, 0),
      items,
    }));
  });

  protected catKey(c: CategoryId): Key {
    return `cat.${c}` as Key;
  }

  protected pct(share: number): string {
    return `${Math.round(share * 100)}%`;
  }

  protected iconOf(e: Expense): IconName {
    return CATEGORY_ICONS[e.category];
  }

  protected titleOf(e: Expense): string {
    const cat = this.i.t(this.catKey(e.category));
    return e.store ? `${e.store} · ${cat}` : e.note ? `${cat} · ${e.note}` : cat;
  }

  protected async remove(e: Expense): Promise<void> {
    await this.store.removeExpense(e.id);
    const toast = await this.toasts.create({
      message: `${this.titleOf(e)} −${this.i.money(e.amount)} ${this.i.currency}`,
      duration: 4000,
      position: 'bottom',
      buttons: [{ text: '↺', role: 'cancel', handler: () => this.undo(e) }],
    });
    await toast.present();
  }

  private async undo(e: Expense): Promise<void> {
    await this.store.addExpense({ ...e });
  }
}
