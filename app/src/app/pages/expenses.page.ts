import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonFooter, ToastController } from '@ionic/angular';
import { addDays, diffDays } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { CategoryId, CATEGORY_COLORS, Expense } from '../core/models';
import { CATEGORY_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

const CHART_H = 92;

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
          <section class="card" [attr.aria-label]="i.t('exp.spentMonth')">
            <div class="card-row" style="align-items: flex-end">
              <div style="display: flex; flex-direction: column; gap: 4px">
                <span class="muted" style="font-size: 15px">{{ i.t('exp.spentMonth') }}</span>
                <span style="display: flex; align-items: baseline; gap: 6px">
                  <span class="num" style="font-size: 30px; font-weight: 700; letter-spacing: -0.6px">{{ i.money(s.spentCycle) }}</span>
                  <span class="muted strong">{{ i.currency }}</span>
                </span>
              </div>
              <span class="small muted" style="padding-bottom: 6px">{{ i.t('exp.of', { n: i.dinars(s.flexible) }) }}</span>
            </div>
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
              <span class="legend-line"><i class="dot" style="background: var(--ink)"></i>{{ i.t('exp.above') }}</span>
              <span class="legend-line"><i></i>{{ i.t('exp.perDay', { n: i.dinars(s.baseDaily) }) }}</span>
            </div>
          </section>

          @if (s.byCategory.length) {
            <section class="card" style="gap: 12px" [attr.aria-label]="i.t('exp.byCategory')">
              <h2 style="font-size: 17px">{{ i.t('exp.byCategory') }}</h2>
              <div class="donut-row">
                <div class="donut" role="img" [attr.aria-label]="donutLabel()" [style.background]="donut()">
                  <div class="donut-hole">
                    <span class="num">{{ i.money(s.spentCycle) }}</span>
                    <small>{{ i.t('exp.thisMonth') }}</small>
                  </div>
                </div>
                @if (selected(); as sel) {
                  <div class="donut-detail">
                    <span class="name"><i class="dot" [style.background]="colors[sel.id]" style="width: 10px; height: 10px; border-radius: 5px"></i>{{ i.t(catKey(sel.id)) }}</span>
                    <span style="display: flex; align-items: baseline; gap: 4px"><span class="num amount">{{ i.money(sel.amount) }}</span><span class="small strong muted">{{ i.currency }}</span></span>
                    <span class="small muted">{{ i.t('exp.ofAll', { p: pct(sel.share) }) }}</span>
                  </div>
                }
              </div>
              <div class="legend-grid" role="group" [attr.aria-label]="i.t('exp.byCategory')">
                @for (c of s.byCategory; track c.id) {
                  <button type="button" [attr.aria-pressed]="selected()?.id === c.id" (click)="pick.set(c.id)">
                    <i class="dot" [style.background]="colors[c.id]" style="width: 10px; height: 10px; border-radius: 5px"></i>
                    <span class="label">{{ i.t(catKey(c.id)) }}</span>
                    <span class="num">{{ pct(c.share) }}</span>
                  </button>
                }
              </div>
            </section>
          }

          <section class="rows" [attr.aria-label]="i.t('exp.list')">
            <h2 class="section-title" style="font-size: 17px; margin-top: 4px">{{ i.t('exp.list') }}</h2>
            @for (g of groups(); track g.day) {
              <h3 class="day-title">{{ g.label }} · <span class="num">{{ i.money(g.total) }}</span></h3>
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
  protected readonly pick = signal<CategoryId | null>(null);

  protected readonly selected = computed(() => {
    const cats = this.store.snapshot()?.byCategory ?? [];
    return cats.find((c) => c.id === this.pick()) ?? cats[0] ?? null;
  });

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
