import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Companion, GoalView } from '../core/companion';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { parseAmount } from '../core/money';
import { SeasonId } from '../core/models';
import { suggestTarget } from '../core/seasons';
import { GOAL_ICONS, Icon, IconName, SEASON_ICONS } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

/** Goals: what you save for, when it will be ready, the season funds and the money tools. */
@Component({
  selector: 'app-goals',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <div class="greet">
            <h1>{{ i.t('goals.title') }}</h1>
            <small>{{ i.t('goals.perMonth', { n: i.dinars(c.perMonth()) }) }}</small>
          </div>
          <a class="round-btn" routerLink="/goals/new"><app-icon name="plus" [weight]="2.4" />{{ i.t('goals.new') }}</a>
        </header>
        </div>
        <div class="sheet kit-sheet">

        <nav class="kit-tiles" [attr.aria-label]="i.t('goals.title')">
          @for (g of c.goals(); track g.goal.id; let n = $index) {
            <a class="kit-tile" [class.on]="n === 0 && !g.goal.done" [routerLink]="['/goals', g.goal.id]" [style.animation-delay.ms]="50 * n">
              <span class="kit-tile-ico"><app-icon [name]="g.goal.done ? 'check' : icon(g.goal.kind)" [size]="34" [weight]="1.6" /></span>
              <span class="kit-tile-name">{{ g.goal.name }}</span>
            </a>
          }
          <a class="kit-tile" routerLink="/goals/new">
            <span class="kit-tile-ico add"><app-icon name="plus" [size]="34" [weight]="1.8" /></span>
            <span class="kit-tile-name">{{ i.t('goals.new') }}</span>
          </a>
        </nav>

        @if (c.main(); as g) {
          <a class="card hero goal-hero" [routerLink]="['/goals', g.goal.id]">
            <span class="goal-hero-top">
              <span class="goal-hero-ico"><app-icon [name]="icon(g.goal.kind)" [size]="22" /></span>
              <span class="row-text">
                <b style="font-size: 17px">{{ g.goal.name }}</b>
                <small class="hero-muted">{{ etaText(g) }}</small>
              </span>
              <span class="num" style="font-size: 26px; font-weight: 700">{{ pct(g.progress) }} %</span>
            </span>
            <span class="progress on-brand" role="img" [attr.aria-label]="i.t('goal.progressLabel', { pct: pct(g.progress) })"><i [style.width.%]="g.progress * 100"></i></span>
            <span class="card-row small">
              <span><span class="num strong">{{ i.dinars(g.saved) }}</span> / {{ i.dinars(g.goal.target) }} {{ i.currency }}</span>
              @if (g.plan && g.plan.nextShare > 0) { <span class="hero-muted">{{ i.t('goal.nextShare', { n: i.dinars(g.plan.nextShare) }) }}</span> }
            </span>
            @if (g.goal.best; as b) {
              <span class="watch-line"><app-icon name="eye" [size]="16" />{{ i.t('goal.seen', { n: i.dinars(b.price) }) }}</span>
            }
          </a>
        } @else {
          <section class="card" style="align-items: flex-start">
            <span class="row-icon goal-ico"><app-icon name="target" /></span>
            <h2>{{ i.t('goal.firstTitle') }}</h2>
            <p class="small muted" style="margin: 0; line-height: 19px">{{ i.t('goals.emptyText') }}</p>
            <a class="btn btn-primary" style="flex: none; align-self: stretch" routerLink="/goals/new">{{ i.t('goals.new') }}</a>
          </section>
        }

        @if (others().length) {
          <section class="card" [attr.aria-label]="i.t('goals.others')">
            <h2>{{ i.t('goals.others') }}</h2>
            @for (g of others(); track g.goal.id; let idx = $index) {
              <div class="row">
                <a class="row goal-row" [routerLink]="['/goals', g.goal.id]">
                  <span class="row-icon goal-ico" [class.done]="g.goal.done"><app-icon [name]="g.goal.done ? 'check' : icon(g.goal.kind)" /></span>
                  <span class="row-text">
                    <b>{{ g.goal.name }}</b>
                    <small>{{ g.goal.done ? i.t('goal.doneTag') : etaText(g) }}</small>
                    @if (!g.goal.done) { <span class="progress"><i [style.width.%]="g.progress * 100"></i></span> }
                  </span>
                </a>
                @if (!g.goal.done) {
                  <span class="order-btns">
                    <button class="row-delete" (click)="store.moveGoal(g.goal.id, -1)" [attr.aria-label]="i.t('goals.up', { name: g.goal.name })"><app-icon name="up" [size]="18" /></button>
                  </span>
                }
              </div>
            }
            <p class="divided">{{ i.t('goals.orderNote') }}</p>
          </section>
        }

        <section class="card" [attr.aria-label]="i.t('season.title')">
          <h2>{{ i.t('season.title') }}</h2>
          <p class="small muted" style="margin: 0; line-height: 18px">{{ i.t('season.sub') }}</p>
          @for (s of c.seasons(); track s.id) {
            <div class="season">
              <div class="row" style="min-height: 52px">
                <span [class]="'row-icon season-' + s.id"><app-icon [name]="seasonIcon(s.id)" /></span>
                <span class="row-text">
                  <b>{{ i.t(seasonKey(s.id)) }}</b>
                  <small>{{ s.now ? i.t('season.now') : i.t('season.when', { date: i.shortDate(s.start), n: s.daysLeft }) }}</small>
                </span>
                <button class="switch" role="switch" [attr.aria-checked]="s.on" [attr.aria-label]="i.t(seasonKey(s.id))" (click)="toggleSeason(s.id, !s.on, s.target)"><i></i></button>
              </div>
              @if (s.on) {
                <div class="season-body">
                  <label class="field" style="flex: 1">
                    {{ i.t('season.target') }}
                    <span class="field-box" style="min-height: 48px">
                      <input class="num" inputmode="decimal" [value]="s.target || ''" placeholder="300" (change)="setTarget(s.id, $event)" />
                      <span class="unit">{{ i.currency }}</span>
                    </span>
                  </label>
                  <span class="season-facts small">
                    <span><span class="num strong">{{ i.dinars(s.saved) }}</span> {{ i.t('season.saved') }}</span>
                    @if (!s.now && s.target > 0) { <span class="muted">{{ i.t('season.perMonth', { n: i.dinars(s.perMonth) }) }}</span> }
                  </span>
                </div>
                @if (suggestion(s.id); as n) {
                  @if (n !== s.target) {
                    <button class="chip dashed" style="align-self: flex-start" (click)="store.setSeason(s.id, { target: n })">{{ i.t('season.suggest', { n: i.dinars(n) }) }}</button>
                  }
                }
              }
            </div>
          }
          <p class="divided">{{ i.t('season.note') }}</p>
        </section>

        <section class="card" [attr.aria-label]="i.t('round.title')">
          <div class="row" style="min-height: 44px">
            <span class="row-icon goal-ico"><app-icon name="coins" /></span>
            <span class="row-text"><b>{{ i.t('round.title') }}</b><small>{{ i.t('round.sub') }}</small></span>
            <button class="switch" role="switch" [attr.aria-checked]="roundUp().on" [attr.aria-label]="i.t('round.title')" (click)="toggleRound()" [disabled]="!roundTargets().length"><i></i></button>
          </div>
          @if (roundUp().on && roundTargets().length > 1) {
            <div class="chips">
              @for (t of roundTargets(); track t.id) {
                <button class="chip brand" role="radio" [attr.aria-checked]="roundUp().fundId === t.id" (click)="store.setRoundUp({ on: true, fundId: t.id })">{{ t.name }}</button>
              }
            </div>
          }
          @if (roundedThisMonth() > 0) {
            <span class="small muted">{{ i.t('round.month', { n: i.money(roundedThisMonth()) }) }}</span>
          }
        </section>

        <h2 class="section-title" style="margin: 6px 4px 0">{{ i.t('tools.title') }}</h2>
        <div class="tools">
          <a class="card tool" routerLink="/tools/car">
            <span class="row-icon goal-ico"><app-icon name="car" /></span>
            <b>{{ i.t('car.title') }}</b>
            <small class="muted">{{ i.t('tools.carSub') }}</small>
          </a>
          <a class="card tool" routerLink="/tools/jam3iya">
            <span class="row-icon goal-ico"><app-icon name="users" /></span>
            <b>{{ i.t('jam.title') }}</b>
            <small class="muted">{{ i.t('tools.jamSub') }}</small>
          </a>
        </div>
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="goals" /></ion-footer>
  `,
})
export class GoalsPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly c = inject(Companion);

  protected readonly others = computed(() => {
    const main = this.c.main();
    return this.c.goals().filter((g) => g !== main).sort((a, b) => Number(!!a.goal.done) - Number(!!b.goal.done));
  });

  protected readonly roundUp = computed(() => this.store.data().roundUp);

  protected readonly roundTargets = computed(() => [
    ...this.c.goals().filter((g) => !g.goal.done).map((g) => ({ id: g.goal.id, name: g.goal.name })),
    ...this.c.seasons().filter((s) => s.on).map((s) => ({ id: `season:${s.id}`, name: this.i.t(this.seasonKey(s.id)) })),
  ]);

  protected readonly roundedThisMonth = computed(() => {
    const plan = this.store.plan();
    if (!plan) return 0;
    return this.store.data().moves.filter((m) => m.source === 'roundup' && m.day >= plan.cycleStart).reduce((s, m) => s + m.amount, 0);
  });

  private readonly suggestions = computed(() => {
    const expenses = this.store.data().expenses;
    const today = this.store.today();
    const out = new Map<SeasonId, number | null>();
    for (const id of ['ramadan', 'aid', 'rentree', 'ete'] as SeasonId[]) out.set(id, suggestTarget(id, expenses, today));
    return out;
  });

  protected suggestion(id: SeasonId): number | null {
    return this.suggestions().get(id) ?? null;
  }

  protected icon(kind: string): IconName {
    return GOAL_ICONS[kind] ?? 'target';
  }

  protected seasonIcon(id: string): IconName {
    return SEASON_ICONS[id];
  }

  protected seasonKey(id: SeasonId): Key {
    return `season.${id}` as Key;
  }

  protected pct(p: number): number {
    return Math.floor(p * 100);
  }

  protected etaText(g: GoalView): string {
    if (g.progress >= 1) return this.i.t('goal.reached');
    const eta = g.plan?.eta;
    if (!eta) return this.i.t('goal.noEta');
    if (g.plan?.late && g.goal.deadline) return this.i.t('goal.late', { date: this.i.monthYear(eta) });
    return this.i.t('goal.readyIn', { date: this.i.monthYear(eta) });
  }

  protected toggleSeason(id: SeasonId, on: boolean, target: number): void {
    const suggested = this.suggestion(id);
    this.store.setSeason(id, { on, target: target || suggested || 0 });
  }

  protected setTarget(id: SeasonId, e: Event): void {
    const n = parseAmount((e.target as HTMLInputElement).value);
    this.store.setSeason(id, { target: n ?? 0 });
  }

  protected toggleRound(): void {
    const ru = this.roundUp();
    const first = this.roundTargets()[0]?.id ?? null;
    this.store.setRoundUp(ru.on ? { on: false, fundId: ru.fundId } : { on: true, fundId: ru.fundId && this.roundTargets().some((t) => t.id === ru.fundId) ? ru.fundId : first });
  }
}
