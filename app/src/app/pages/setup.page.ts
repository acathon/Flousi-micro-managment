import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { flexibleOf } from '../core/budget';
import { addDays, addMonths, cycleStartFor, diffDays } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { parseAmount, round3 } from '../core/money';
import { Bill, Lang, Plan } from '../core/models';
import { Icon } from '../shared/icon';

const RATES = [0.05, 0.1, 0.15, 0.2];
const PRESETS: Record<Lang, string[]> = {
  fr: ['Loyer', 'STEG', 'SONEDE', 'Internet', 'Transport'],
  ar: ['الكراء', 'الستاغ', 'الصوناد', 'الإنترنت', 'النقل'],
  en: ['Rent', 'STEG', 'SONEDE', 'Internet', 'Transport'],
};

/** Salary day by default: the 25th, this month or next. */
function defaultPayday(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const thisMonth = `${y}-${String(m).padStart(2, '0')}-25`;
  return d < 25 ? thisMonth : addMonths(thisMonth, 1);
}

@Component({
  selector: 'app-setup',
  imports: [IonContent, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <form class="page" (submit)="$event.preventDefault(); submit()" novalidate>
        <div class="segment" role="radiogroup" aria-label="Langue / اللغة / Language">
          <button type="button" role="radio" [attr.aria-checked]="i.lang() === 'fr'" (click)="store.setLang('fr')">Français</button>
          <button type="button" role="radio" [attr.aria-checked]="i.lang() === 'ar'" (click)="store.setLang('ar')" lang="ar">العربية</button>
          <button type="button" role="radio" [attr.aria-checked]="i.lang() === 'en'" (click)="store.setLang('en')">English</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px; padding-top: 4px">
          <h1 style="margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.4px">{{ i.t('setup.title') }}</h1>
          <p class="muted" style="margin: 0; font-size: 15px; line-height: 21px">{{ i.t('setup.sub') }}</p>
        </div>

        <div class="field-row">
          <label class="field">
            {{ i.t('setup.salary') }}
            <span class="field-box">
              <input class="big num" inputmode="decimal" autocomplete="off" [value]="salaryText()" (input)="salaryText.set(value($event))" placeholder="2400" />
              <span class="unit">{{ i.currency }}</span>
            </span>
          </label>
          <label class="field">
            {{ i.t('setup.payday') }}
            <span class="field-box">
              <input type="date" [min]="minPayday" [max]="maxPayday" [value]="payday()" (change)="payday.set(value($event))" />
            </span>
          </label>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px">
          <div class="card-row small strong" style="color: var(--ink-2)">
            <span>{{ i.t('setup.savings') }}</span>
            <span class="good">{{ i.t('setup.perMonth', { n: i.dinars(savings()) }) }}</span>
          </div>
          <div class="choice-grid" role="radiogroup" [attr.aria-label]="i.t('setup.savings')">
            @for (r of rates; track r) {
              <button type="button" class="choice num" role="radio" [attr.aria-checked]="rate() === r" (click)="rate.set(r)">{{ r * 100 }} %</button>
            }
          </div>
          <span class="small muted">{{ i.t('setup.savingsNote') }}</span>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px">
          <div class="card-row small strong" style="color: var(--ink-2)">
            <span>{{ i.t('setup.bills') }}</span>
            <span class="num">{{ i.dinars(billsTotal()) }} {{ i.currency }}</span>
          </div>
          @for (b of bills(); track b.id) {
            <div class="field-row" style="align-items: center">
              <span class="field-box" style="min-height: 48px; flex-grow: 1.4">
                <input [attr.aria-label]="i.t('setup.billName')" [value]="b.label" (input)="editBill(b.id, 'label', value($event))" />
              </span>
              <span class="field-box" style="min-height: 48px">
                <input class="num" inputmode="decimal" [attr.aria-label]="i.t('setup.billAmount') + ' ' + b.label" [value]="b.amount || ''" placeholder="0" (input)="editBill(b.id, 'amount', value($event))" />
                <span class="unit">{{ i.currency }}</span>
              </span>
              <button type="button" class="row-delete" style="flex: none" [attr.aria-label]="i.t('setup.removeBill', { name: b.label })" (click)="removeBill(b.id)"><app-icon name="close" /></button>
            </div>
          }
          <div class="chips">
            @for (p of missingPresets(); track p) {
              <button type="button" class="chip dashed" (click)="addBill(p)">+ {{ p }}</button>
            }
            <button type="button" class="chip dashed" (click)="addBill('')">{{ i.t('setup.addBill') }}</button>
          </div>
        </div>

        <section class="card" style="gap: 6px" [attr.aria-label]="i.t('setup.daily')">
          <span class="muted" style="font-size: 15px">{{ i.t('setup.daily') }}</span>
          <span style="display: flex; align-items: baseline; gap: 6px">
            <span class="num good" style="font-size: 36px; font-weight: 700; letter-spacing: -0.8px">{{ i.money(daily()) }}</span>
            <span class="muted strong" style="font-size: 17px">{{ i.currency }}</span>
          </span>
          <span class="small muted" style="line-height: 18px">{{ formula() }}</span>
        </section>

        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button type="submit" class="btn btn-primary" style="flex: none">{{ editing ? i.t('setup.save') : i.t('setup.create') }}</button>
      </form>
    </ion-content>
  `,
})
export class SetupPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  private readonly router = inject(Router);

  protected readonly rates = RATES;
  private readonly existing = this.store.plan();
  protected readonly editing = !!this.existing;
  private readonly today = this.store.today();
  protected readonly minPayday = addDays(this.today, 1);
  protected readonly maxPayday = addDays(this.today, 31);

  protected readonly salaryText = signal(this.existing ? String(this.existing.salary) : '');
  protected readonly payday = signal(this.existing?.nextPayday ?? defaultPayday(this.today));
  protected readonly rate = signal(this.existing?.savingsRate ?? 0.1);
  protected readonly bills = signal<Bill[]>(this.existing?.bills ?? []);
  protected readonly error = signal('');

  protected readonly salary = computed(() => parseAmount(this.salaryText()) ?? 0);
  protected readonly savings = computed(() => round3(this.salary() * this.rate()));
  protected readonly billsTotal = computed(() => round3(this.bills().reduce((s, b) => s + b.amount, 0)));
  private readonly draft = computed<Plan>(() => ({
    salary: this.salary(),
    savingsRate: this.rate(),
    bills: this.bills().filter((b) => b.amount > 0),
    cycleStart: this.cycleStart(),
    nextPayday: this.payday(),
  }));
  private readonly cycleStart = computed(() => {
    // Editing never moves the start of the current month: a new salary has its own screen (salary.page.ts).
    if (this.existing) return this.existing.cycleStart;
    const start = cycleStartFor(this.payday());
    return start > this.today ? this.today : start;
  });
  protected readonly days = computed(() => Math.max(1, diffDays(this.payday(), this.cycleStart())));
  protected readonly flexible = computed(() => flexibleOf(this.draft()));
  protected readonly daily = computed(() => round3(this.flexible() / this.days()));
  protected readonly formula = computed(() =>
    this.i.t('setup.formula', {
      salary: this.i.dinars(this.salary()),
      savings: this.i.dinars(this.savings()),
      bills: this.i.dinars(this.billsTotal()),
      flex: this.i.dinars(this.flexible()),
      days: this.days(),
    }),
  );
  protected readonly missingPresets = computed(() => {
    const used = new Set(this.bills().map((b) => b.label.toLowerCase()));
    return PRESETS[this.i.lang()].filter((p) => !used.has(p.toLowerCase()));
  });

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected addBill(label: string): void {
    this.bills.update((list) => [...list, { id: crypto.randomUUID(), label, amount: 0 }]);
  }

  protected removeBill(id: string): void {
    this.bills.update((list) => list.filter((b) => b.id !== id));
  }

  protected editBill(id: string, field: 'label' | 'amount', text: string): void {
    this.bills.update((list) =>
      list.map((b) => (b.id !== id ? b : field === 'label' ? { ...b, label: text } : { ...b, amount: parseAmount(text) ?? 0 })),
    );
  }

  protected async submit(): Promise<void> {
    if (this.salary() <= 0) return this.error.set(this.i.t('setup.errorSalary'));
    if (this.payday() <= this.today || this.payday() > this.maxPayday) return this.error.set(this.i.t('setup.errorPayday'));
    if (this.flexible() <= 0) return this.error.set(this.i.t('setup.tooMuch'));
    this.error.set('');
    const plan = this.draft();
    await this.store.savePlan(plan);

    // Set up in the middle of a salary month: assume the days before Flousi went at the plan's pace.
    const elapsed = diffDays(this.today, plan.cycleStart);
    if (!this.editing && elapsed > 0) {
      await this.store.addExpense({
        amount: round3((this.flexible() * elapsed) / this.days()),
        category: 'other',
        note: this.i.t('setup.before'),
        day: addDays(this.today, -1),
        time: '23:59',
        source: 'manual',
      });
    }
    await this.router.navigateByUrl(this.editing ? '/settings' : '/today', { replaceUrl: true });
  }
}
