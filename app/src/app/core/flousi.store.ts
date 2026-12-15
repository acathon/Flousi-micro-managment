import { computed, inject, Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { computeSnapshot, inCycle, rollover, Snapshot, totalSaved } from './budget';
import { dayKey, timeKey } from './dates';
import { I18n } from './i18n.service';
import { round3 } from './money';
import { AppData, CategoryId, CATEGORY_COLORS, EMPTY_DATA, Expense, Lang, Plan } from './models';
import { WidgetBridge } from './widget-bridge';

const STORAGE_KEY = 'flousi-data';

export interface NewExpense {
  amount: number;
  category: CategoryId;
  store?: string;
  note?: string;
  day?: string;
  time?: string;
  source: Expense['source'];
}

/** All of the user's data, kept on the phone only (Capacitor Preferences). */
@Injectable({ providedIn: 'root' })
export class FlousiStore {
  private readonly i18n = inject(I18n);
  private readonly widget = inject(WidgetBridge);

  readonly data = signal<AppData>(EMPTY_DATA);
  readonly now = signal(new Date());
  /** set when a new salary month started since the last visit */
  readonly newCycle = signal(false);

  readonly today = computed(() => dayKey(this.now()));
  readonly plan = computed(() => this.data().plan);
  readonly snapshot = computed<Snapshot | null>(() => {
    const plan = this.plan();
    return plan ? computeSnapshot(plan, this.data().expenses, this.today()) : null;
  });
  readonly cycleExpenses = computed(() => {
    const plan = this.plan();
    if (!plan) return [];
    return this.data()
      .expenses.filter((e) => inCycle(plan, e))
      .sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time));
  });
  readonly todayExpenses = computed(() => this.cycleExpenses().filter((e) => e.day === this.today()));
  readonly saved = computed(() => totalSaved(this.data()));

  async init(): Promise<void> {
    let data = EMPTY_DATA;
    try {
      const { value } = await Preferences.get({ key: STORAGE_KEY });
      if (value) data = { ...EMPTY_DATA, ...JSON.parse(value) };
    } catch (err) {
      console.error('could not read saved data', err);
    }
    this.i18n.setLang(data.lang);
    this.data.set(data);
    await this.checkDay();
    setInterval(() => this.checkDay(), 60_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.checkDay();
    });
    this.publishWidget();
  }

  /** Called every minute and when the app comes back: moves to a new day or salary month. */
  async checkDay(): Promise<void> {
    const before = this.today();
    this.now.set(new Date());
    const rolled = rollover(this.data(), this.today());
    if (rolled !== this.data()) {
      this.newCycle.set(true);
      await this.commit(rolled);
    } else if (before !== this.today()) {
      this.publishWidget();
    }
  }

  async savePlan(plan: Plan): Promise<void> {
    await this.commit({ ...this.data(), plan });
  }

  async setLang(lang: Lang): Promise<void> {
    this.i18n.setLang(lang);
    await this.commit({ ...this.data(), lang });
  }

  async addExpense(input: NewExpense): Promise<Expense> {
    const now = new Date();
    const expense: Expense = {
      id: crypto.randomUUID(),
      amount: round3(input.amount),
      category: input.category,
      day: input.day ?? dayKey(now),
      time: input.time ?? timeKey(now),
      store: input.store?.trim() || undefined,
      note: input.note?.trim() || undefined,
      source: input.source,
    };
    await this.commit({ ...this.data(), expenses: [...this.data().expenses, expense] });
    return expense;
  }

  async removeExpense(id: string): Promise<void> {
    await this.commit({ ...this.data(), expenses: this.data().expenses.filter((e) => e.id !== id) });
  }

  async reset(): Promise<void> {
    await this.commit({ ...EMPTY_DATA, lang: this.data().lang });
  }

  private async commit(data: AppData): Promise<void> {
    this.data.set(data);
    await Preferences.set({ key: STORAGE_KEY, value: JSON.stringify(data) });
    this.publishWidget();
  }

  private publishWidget(): void {
    const s = this.snapshot();
    const i = this.i18n;
    const plan = this.plan();
    if (!s || !plan) {
      this.widget.update({ hasPlan: false, lang: i.lang(), setupLabel: i.t('setup.create') });
      return;
    }
    const used = s.flexible > 0 ? Math.min(100, Math.round((s.spentCycle / s.flexible) * 100)) : 0;
    this.widget.update({
      hasPlan: true,
      lang: i.lang(),
      rtl: i.rtl,
      currency: i.currency,
      // raw numbers: the widget recomputes today's budget after midnight if the app stays closed
      day: this.today(),
      nextPayday: plan.nextPayday,
      rawFlexible: s.flexible,
      rawSpentCycle: s.spentCycle,
      decimalSep: i.lang() === 'en' ? '.' : ',',
      payInPattern: i.t('widget.payIn', { n: '{n}' }),
      statusOkLabel: i.t('status.ok'),
      openLabel: i.t('widget.open'),
      todayLabel: i.t('today.title'),
      leftToday: i.money(Math.abs(s.leftToday)),
      leftTodayNegative: s.leftToday < 0,
      todayLeftPct: s.dailyBudget > 0 ? Math.max(0, Math.round((s.leftToday / s.dailyBudget) * 100)) : 0,
      status: s.status,
      statusLabel: i.t(`status.${s.status}`),
      payIn: i.t('widget.payIn', { n: s.daysLeft }),
      leftCycleLabel: i.t('salary.left'),
      leftCycle: i.money(s.leftCycle),
      monthLabel: i.t('widget.month'),
      spentCycle: i.money(s.spentCycle),
      budgetUsed: used,
      budgetUsedLabel: i.t('widget.budgetUsed'),
      categories: s.byCategory.map((c) => ({
        label: i.t(`cat.${c.id}`),
        pct: Math.round(c.share * 100),
        color: CATEGORY_COLORS[c.id],
      })),
      savedLabel: i.t('widget.saved'),
      saved: i.money(this.saved(), 0),
      scanLabel: i.t('action.scan'),
      addLabel: i.t('action.add'),
    });
  }
}
