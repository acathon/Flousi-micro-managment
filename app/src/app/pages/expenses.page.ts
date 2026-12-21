import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonFooter, ToastController } from '@ionic/angular';
import { addDays } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { CategoryId, CATEGORY_COLORS, Expense } from '../core/models';
import { CATEGORY_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

interface HeatCell {
  day: string;
  n: number;
  cls: string;
  isToday: boolean;
  label: string;
}

/** The month: where the salary goes, by category and day by day, then every expense. */
@Component({
  selector: 'app-expenses',
  imports: [IonContent, IonFooter, TabBar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <h1>{{ i.t('exp.title') }}</h1>
          @if (store.plan(); as plan) {
            <span class="round-btn" style="cursor: default">{{ i.shortDate(plan.cycleStart) }} – {{ i.shortDate(plan.nextPayday) }}</span>
          }
        </header>
        </div>
        <div class="sheet kit-sheet">

        @if (store.snapshot(); as s) {
          <section class="card" [attr.aria-label]="i.t('salary.title')">
            <div class="card-row">
              <h2>{{ i.t('salary.title') }} · <span class="num">{{ i.money(store.plan()!.salary, 0) }}</span> {{ i.currency }}</h2>
              <span class="small muted">{{ s.daysLeft === 1 ? i.t('salary.payTomorrow') : i.t('salary.payIn', { n: s.daysLeft }) }}</span>
            </div>
            <div class="split" role="img" [attr.aria-label]="splitLabel()">
              <div [style.width.%]="splitPct().savings" style="background: var(--violet)"></div>
              <div [style.width.%]="splitPct().bills" style="background: var(--lavender)"></div>
              <div [style.width.%]="splitPct().spent" style="background: var(--brand)"></div>
              <div style="background: var(--track)"></div>
            </div>
            <div class="split-legend">
              <span><i class="dot" style="background: var(--violet)"></i><span class="label">{{ i.t('salary.savings') }}</span><span class="num">{{ whole(s.split.savings) }}</span></span>
              <span><i class="dot" style="background: var(--lavender)"></i><span class="label">{{ i.t('salary.bills') }}</span><span class="num">{{ whole(s.split.bills) }}</span></span>
              <span><i class="dot" style="background: var(--brand)"></i><span class="label">{{ i.t('salary.spent') }}</span><span class="num">{{ whole(s.split.spent) }}</span></span>
              <span><i class="dot" style="background: var(--track); box-shadow: inset 0 0 0 1px var(--border)"></i><span class="label strong" style="color: var(--ink)">{{ i.t('salary.left') }}</span><span class="num" style="font-weight: 700">{{ i.dinars(s.split.left) }}</span></span>
            </div>
            <p class="divided">{{ paceText() }}</p>
          </section>

          <section class="card" style="gap: 12px" [attr.aria-label]="i.t('exp.heatLabel')">
            <h2>{{ i.t('exp.daily') }}</h2>
            <div class="heatmap" role="group" [attr.aria-label]="i.t('exp.heatLabel')">
              @for (w of heat().head; track $index) {
                <span class="heat-head" aria-hidden="true">{{ w }}</span>
              }
              @for (c of heat().cells; track $index) {
                @if (c) {
                  <button type="button" [class]="'heat-cell ' + c.cls" [class.today]="c.isToday"
                          [attr.aria-pressed]="dayShown()?.day === c.day" [attr.aria-label]="c.label" (click)="pickDay.set(c.day)">{{ c.n }}</button>
                } @else {
                  <span aria-hidden="true"></span>
                }
              }
            </div>
            @if (dayShown(); as d) {
              <p class="heat-day" aria-live="polite">{{ d.label }}</p>
            }
            <div class="heat-legend tiny muted">
              <span class="legend-line">{{ i.t('exp.less') }}<i class="sq l0"></i><i class="sq l1"></i><i class="sq l2"></i><i class="sq l3"></i>{{ i.t('exp.more') }}</span>
              <span class="legend-line"><i class="sq over"></i>{{ i.t('exp.above') }}</span>
            </div>
            <p class="divided" style="padding-top: 10px">{{ i.t('exp.perDay', { n: i.dinars(s.baseDaily) }) }}</p>
          </section>

          @if (s.byCategory.length) {
            <section class="card" style="gap: 14px" [attr.aria-label]="i.t('exp.byCategory')">
              <h2>{{ i.t('exp.byCategory') }}</h2>
              <div class="donut-row">
                <div class="donut" role="img" [attr.aria-label]="donutLabel()" [style.background]="donut()">
                  <div class="donut-hole">
                    <span class="num">{{ whole(s.spentCycle) }}</span>
                    <small>{{ i.t('exp.thisMonth') }}</small>
                  </div>
                </div>
                @if (selected(); as sel) {
                  <div class="donut-detail">
                    <span class="name"><i class="dot" [style.background]="colors[sel.id]" style="width: 10px; height: 10px; border-radius: 5px"></i>{{ i.t(catKey(sel.id)) }}</span>
                    <span style="display: flex; align-items: baseline; gap: 4px"><span class="num amount">{{ whole(sel.amount) }}</span><span class="small strong muted">{{ i.currency }}</span></span>
                    <span class="small muted">{{ i.t('exp.ofAll', { p: pct(sel.share) }) }}</span>
                  </div>
                }
              </div>
              <div class="cat-bars" role="group" [attr.aria-label]="i.t('exp.byCategory')">
                @for (c of s.byCategory; track c.id) {
                  <button type="button" class="cat-bar" [attr.aria-pressed]="selected()?.id === c.id" (click)="pick.set(c.id)">
                    <span class="cat-name"><span [class]="'row-icon small cat-' + c.id"><app-icon [name]="icons[c.id]" [size]="16" /></span>{{ i.t(catKey(c.id)) }}</span>
                    <span class="num cat-amount">{{ whole(c.amount) }} <small class="muted">{{ pct(c.share) }}</small></span>
                    <span class="cat-track"><i [style.width.%]="c.share * 100" [style.background]="colors[c.id]"></i></span>
                  </button>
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
  protected readonly icons = CATEGORY_ICONS;
  /** Totals in whole dinars, rounded to the nearest; single expenses keep their millimes. */
  protected readonly whole = (n: number) => this.i.money(Math.round(n), 0);

  protected readonly pick = signal<CategoryId | null>(null);
  protected readonly pickDay = signal<string | null>(null);

  /** The category shown beside the donut: the one tapped, else the biggest. */
  protected readonly selected = computed(() => {
    const cats = this.store.snapshot()?.byCategory ?? [];
    return cats.find((c) => c.id === this.pick()) ?? cats[0] ?? null;
  });

  protected readonly donut = computed(() => {
    const cats = this.store.snapshot()?.byCategory ?? [];
    const sel = this.selected()?.id;
    let at = 0;
    const stops = cats.map((c) => {
      const from = at;
      at += c.share * 360;
      const color = c.id === sel ? this.colors[c.id] : this.colors[c.id] + '73';
      const gap = cats.length > 1 ? 1.5 : 0;
      return `${color} ${from.toFixed(1)}deg ${(at - gap).toFixed(1)}deg, #ffffff ${(at - gap).toFixed(1)}deg ${at.toFixed(1)}deg`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  });

  protected readonly donutLabel = computed(() =>
    (this.store.snapshot()?.byCategory ?? []).map((c) => `${this.i.t(this.catKey(c.id))} ${this.pct(c.share)}`).join(', '),
  );

  /**
   * The month as a calendar, Monday first: one square per day of the pay cycle, darker blue
   * the more was spent, red above the planned daily average, outlined for days still to come.
   */
  protected readonly heat = computed(() => {
    const s = this.store.snapshot()!;
    const plan = this.store.plan()!;
    const today = this.store.today();
    const perDay = new Map<string, number>();
    for (const e of this.store.cycleExpenses()) perDay.set(e.day, (perDay.get(e.day) ?? 0) + e.amount);
    const monday = (day: string) => (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7;
    const lead = monday(plan.cycleStart);
    const cells: (HeatCell | null)[] = Array.from({ length: lead }, () => null);
    for (let n = 0; n < s.daysTotal; n++) {
      const day = addDays(plan.cycleStart, n);
      const amount = perDay.get(day) ?? 0;
      const future = day > today;
      const ratio = s.baseDaily > 0 ? amount / s.baseDaily : 0;
      const cls = future ? 'future' : amount <= 0 ? 'l0' : ratio > 1 ? 'over' : ratio > 0.8 ? 'l3' : ratio > 0.4 ? 'l2' : 'l1';
      const name = this.i.relativeDay(day, today);
      const label = future
        ? this.i.t('exp.upcoming', { day: name })
        : amount > 0 ? this.i.t('exp.dayTotal', { day: name, n: this.whole(amount) }) : this.i.t('exp.dayNothing', { day: name });
      cells.push({ day, n: Number(day.slice(8)), cls, isToday: day === today, label });
    }
    // 2024-01-01 was a Monday: seven days from it name the columns.
    const head = Array.from({ length: 7 }, (_, k) => this.i.weekdayNarrow(addDays('2024-01-01', k)));
    return { head, cells };
  });

  /** The day spelled out under the calendar: the one tapped, else today. */
  protected readonly dayShown = computed(() => {
    const cells = this.heat().cells.filter((c): c is HeatCell => !!c);
    const want = this.pickDay() ?? this.store.today();
    return cells.find((c) => c.day === want) ?? null;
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
