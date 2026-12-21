import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Companion } from '../core/companion';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { jam3iya } from '../core/jam3iya';
import { parseAmount } from '../core/money';
import { RATES } from '../core/tunisia-rules';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

/** Jam3iya simulator: when you take the pot, and what your place in the order is worth. */
@Component({
  selector: 'app-jam3iya',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/goals" [attr.aria-label]="i.t('coach.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <div class="greet"><h1>{{ i.t('jam.title') }}</h1><small>{{ i.t('jam.sub') }}</small></div>
        </header>
        </div>
        <div class="sheet kit-sheet">

        <div class="field-row">
          <label class="field">
            {{ i.t('jam.perMonth') }}
            <span class="field-box"><input class="big num" inputmode="decimal" [value]="per()" (input)="per.set(v($event))" placeholder="200" /><span class="unit">{{ i.currency }}</span></span>
          </label>
          <label class="field">
            {{ i.t('jam.start') }}
            <span class="field-box"><input type="date" [value]="start()" (change)="start.set(v($event))" /></span>
          </label>
        </div>

        <section class="card" [attr.aria-label]="i.t('jam.members')">
          <div class="card-row"><h2>{{ i.t('jam.members') }}</h2><span class="num strong">{{ members() }}</span></div>
          <input type="range" min="3" max="20" [value]="members()" (input)="setMembers(v($event))" [attr.aria-label]="i.t('jam.members')" class="range" />
          <div class="card-row"><h2>{{ i.t('jam.turn') }}</h2><span class="num strong">{{ i.t('jam.turnN', { n: turn(), total: members() }) }}</span></div>
          <input type="range" min="1" [max]="members()" [value]="turn()" (input)="turn.set(+v($event))" [attr.aria-label]="i.t('jam.turn')" class="range" />
        </section>

        @if (result(); as r) {
          <section class="card hero" [attr.aria-label]="i.t('jam.result')">
            <span class="small hero-muted" style="z-index: 1">{{ i.t('jam.youGet', { date: i.monthYear(r.payoutDay) }) }}</span>
            <span style="display: flex; align-items: baseline; gap: 6px; z-index: 1"><span class="big-stat num">{{ i.dinars(r.pot) }}</span><span class="strong">{{ i.currency }}</span></span>
            <div class="facts" style="z-index: 1">
              <div class="fact"><span class="hero-muted">{{ i.t('jam.paidBefore') }}</span><span class="num strong">{{ i.dinars(r.paidBefore) }} {{ i.currency }}</span></div>
              <div class="fact"><span class="hero-muted">{{ i.t('jam.paidAfter') }}</span><span class="num strong">{{ i.dinars(r.paidAfter) }} {{ i.currency }}</span></div>
              <div class="fact"><span class="hero-muted">{{ i.t('jam.ends') }}</span><span class="strong">{{ i.monthYear(r.lastDay) }}</span></div>
            </div>
          </section>

          <section class="card" [attr.aria-label]="i.t('jam.compare')">
            <h2>{{ i.t('jam.compare') }}</h2>
            @if (r.monthsEarlier > 0) {
              <div class="insight">
                <span class="ico blue"><app-icon name="trend" [weight]="2.2" /></span>
                <span><b>{{ i.t('jam.earlyT', { n: r.monthsEarlier }) }}</b><p>{{ i.t('jam.earlyP', { a: i.dinars(r.advance), i: i.dinars(r.interestAvoided), rate: i.pct(rate) }) }}</p></span>
              </div>
            } @else {
              <div class="insight">
                <span class="ico violet"><app-icon name="piggy" [weight]="2.2" /></span>
                <span><b>{{ i.t('jam.lastT') }}</b><p>{{ i.t('jam.lastP') }}</p></span>
              </div>
            }
            @if (c.main(); as g) {
              <div class="insight">
                <span class="ico brand"><app-icon name="target" [weight]="2.2" /></span>
                <span><b>{{ g.goal.name }}</b><p>{{ goalText() }}</p></span>
              </div>
            }
            @if (budgetShare() > 0) {
              <p class="divided">{{ i.t('jam.budget', { pct: budgetShare() }) }}</p>
            }
          </section>

          <p class="tip" style="margin: 0"><app-icon name="users" [size]="18" />{{ i.t('jam.trust') }}</p>
        } @else {
          <p class="empty">{{ i.t('jam.enter') }}</p>
        }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="goals" /></ion-footer>
  `,
})
export class Jam3iyaPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly c = inject(Companion);
  protected readonly rate = RATES.consumerAverage;

  protected readonly per = signal('');
  protected readonly members = signal(10);
  protected readonly turn = signal(3);
  protected readonly start = signal(this.store.plan()?.nextPayday ?? this.store.today());

  protected readonly perValue = computed(() => parseAmount(this.per()) ?? 0);
  protected readonly result = computed(() => {
    const per = this.perValue();
    if (!per) return null;
    return jam3iya({ perMonth: per, members: this.members(), turn: this.turn(), start: this.start(), loanRatePct: RATES.consumerAverage });
  });

  protected readonly budgetShare = computed(() => {
    const salary = this.store.plan()?.salary ?? 0;
    return salary > 0 ? Math.round((this.perValue() / salary) * 100) : 0;
  });

  protected readonly goalText = computed(() => {
    const g = this.c.main();
    const r = this.result();
    if (!g || !r) return '';
    const left = Math.max(0, g.goal.target - g.saved);
    if (left <= 0) return this.i.t('goal.reached');
    const pct = Math.min(100, Math.round((r.pot / left) * 100));
    const eta = g.plan?.eta;
    return this.i.t(pct >= 100 ? 'jam.goalAll' : 'jam.goalPart', {
      pct,
      date: this.i.monthYear(r.payoutDay),
      eta: eta ? this.i.monthYear(eta) : '—',
    });
  });

  protected v(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected setMembers(value: string): void {
    const n = Number(value);
    this.members.set(n);
    if (this.turn() > n) this.turn.set(n);
  }
}
