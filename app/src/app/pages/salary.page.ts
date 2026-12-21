import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { computeSnapshot, defaultNextPayday, flexibleOf, savingsOf, billsOf } from '../core/budget';
import { addDays, diffDays, isValidDayKey } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { parseAmount } from '../core/money';
import { Plan } from '../core/models';
import { Icon } from '../shared/icon';

/** How far after the day received the following salary may be. */
const MAX_DAYS = 45;

/**
 * A new salary arrived before the planned payday (paid early, a raise, a new job):
 * the current month is closed and the budget counts again from the day it arrived.
 */
@Component({
  selector: 'app-salary',
  imports: [IonContent, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <form class="page" (submit)="$event.preventDefault(); submit()" novalidate>
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a
            class="round-btn icon-only"
            routerLink="/settings"
            [attr.aria-label]="i.t('coach.back')"
            ><app-icon name="back" [flip]="true" [weight]="2.2"
          /></a>
          <h1>{{ i.t('newSalary.title') }}</h1>
        </header>
        </div>
        <div class="sheet kit-sheet">
        <p class="muted" style="margin: 0; font-size: 15px; line-height: 21px">
          {{ i.t('newSalary.sub') }}
        </p>

        <label class="field">
          {{ i.t('newSalary.amount') }}
          <span class="field-box">
            <input
              class="big num"
              inputmode="decimal"
              autocomplete="off"
              [value]="salaryText()"
              (input)="salaryText.set(value($event))"
              placeholder="2400"
            />
            <span class="unit">{{ i.currency }}</span>
          </span>
        </label>

        <div class="field-row">
          <label class="field">
            {{ i.t('newSalary.start') }}
            <span class="field-box">
              <input
                type="date"
                [min]="plan.cycleStart"
                [max]="today"
                [value]="start()"
                (change)="setStart(value($event))"
              />
            </span>
          </label>
          <label class="field">
            {{ i.t('newSalary.next') }}
            <span class="field-box">
              <input
                type="date"
                [min]="minNext()"
                [max]="maxNext()"
                [value]="next()"
                (change)="next.set(value($event))"
              />
            </span>
          </label>
        </div>

        <section class="card" style="gap: 6px" [attr.aria-label]="i.t('setup.daily')">
          <span class="muted" style="font-size: 15px">{{ i.t('setup.daily') }}</span>
          <span style="display: flex; align-items: baseline; gap: 6px">
            <span
              class="num good"
              style="font-size: 36px; font-weight: 700; letter-spacing: -0.8px"
              >{{ i.money(preview()?.dailyBudget ?? 0) }}</span
            >
            <span class="muted strong" style="font-size: 17px">{{ i.currency }}</span>
          </span>
          <span class="small muted" style="line-height: 18px">{{ formula() }}</span>
        </section>

        <p class="small muted" style="margin: 0; line-height: 18px">{{ closing() }}</p>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button type="submit" class="btn btn-primary" style="flex: none">
          {{ i.t('newSalary.confirm', { day: i.shortDate(start()) }) }}
        </button>
        </div>
      </form>
    </ion-content>
  `,
})
export class SalaryPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  private readonly router = inject(Router);

  // the route needs a plan (hasPlan guard)
  protected readonly plan: Plan = this.store.plan()!;
  protected readonly today = this.store.today();

  protected readonly salaryText = signal(String(this.plan.salary));
  protected readonly start = signal(this.today);
  protected readonly minNext = computed(() => addDays(this.today, 1));
  protected readonly maxNext = computed(() => addDays(this.start(), MAX_DAYS));
  protected readonly next = signal(this.defaultNext(this.today));
  protected readonly error = signal('');

  protected readonly salary = computed(() => parseAmount(this.salaryText()) ?? 0);
  private readonly draft = computed<Plan>(() => ({
    ...this.plan,
    salary: this.salary(),
    cycleStart: this.start(),
    nextPayday: this.next(),
  }));
  protected readonly preview = computed(() => {
    const d = this.draft();
    if (!this.validDates()) return null;
    return computeSnapshot(d, this.store.data().expenses, this.today, this.store.data().moves);
  });
  protected readonly formula = computed(() => {
    const d = this.draft();
    return this.i.t('setup.formula', {
      salary: this.i.dinars(d.salary),
      savings: this.i.dinars(savingsOf(d)),
      bills: this.i.dinars(billsOf(d)),
      flex: this.i.dinars(flexibleOf(d)),
      days: Math.max(1, diffDays(d.nextPayday, d.cycleStart)),
    });
  });
  /** What happens to the current month: closed into history, or only changed. */
  protected readonly closing = computed(() => {
    const start = this.start();
    if (start <= this.plan.cycleStart) return this.i.t('newSalary.same');
    const closed: Plan = { ...this.plan, nextPayday: start };
    const s = computeSnapshot(
      closed,
      this.store.data().expenses,
      addDays(start, -1),
      this.store.data().moves,
    );
    return this.i.t('newSalary.closes', {
      from: this.i.shortDate(this.plan.cycleStart),
      to: this.i.shortDate(addDays(start, -1)),
      spent: this.i.dinars(s.spentCycle),
      left: this.i.dinars(s.leftCycle),
    });
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected setStart(day: string): void {
    this.start.set(day);
    if (isValidDayKey(day)) this.next.set(this.defaultNext(day));
  }

  private defaultNext(start: string): string {
    return defaultNextPayday(
      start,
      this.plan.nextPayday,
      addDays(this.today, 1),
      addDays(start, MAX_DAYS),
    );
  }

  private validStart(): boolean {
    const s = this.start();
    return isValidDayKey(s) && s >= this.plan.cycleStart && s <= this.today;
  }

  private validDates(): boolean {
    const n = this.next();
    return this.validStart() && isValidDayKey(n) && n > this.today && n <= this.maxNext();
  }

  protected async submit(): Promise<void> {
    if (this.salary() <= 0) return this.error.set(this.i.t('setup.errorSalary'));
    if (!this.validStart())
      return this.error.set(
        this.i.t('newSalary.errorStart', { from: this.i.shortDate(this.plan.cycleStart) }),
      );
    if (!this.validDates()) return this.error.set(this.i.t('newSalary.errorNext'));
    if (flexibleOf(this.draft()) <= 0) return this.error.set(this.i.t('setup.tooMuch'));
    this.error.set('');
    const ok = await this.store.newSalary({
      salary: this.salary(),
      start: this.start(),
      nextPayday: this.next(),
    });
    if (ok) await this.router.navigateByUrl('/today', { replaceUrl: true });
  }
}
