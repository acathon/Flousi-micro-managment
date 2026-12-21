import { computed, inject, Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';
import { computeSnapshot, inCycle, NewSalary, rollover, savingsOf, Snapshot, startNewSalary, totalSaved } from './budget';
import { DEALS_URL } from '../config';
import { addDays as addDaysKey, dayKey, timeKey } from './dates';
import { DealAlerts } from './deal-alerts';
import { I18n } from './i18n.service';
import { round3 } from './money';
import { cheapestMatch, planFunds, roundUpOf } from './goals';
import { AppData, CategoryId, CATEGORY_COLORS, DealAlerts as AlertSettings, EMPTY_DATA, Expense, Goal, GoalMove, Lang, Plan, ProductDeal, RoundUp, SeasonFund, SeasonId } from './models';
import { seasonView } from './seasons';
import { isListed, isSearchable, MAX_ITEMS, MAX_WORDS_LENGTH, storeNames } from './watchlist';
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
  private readonly alerts = inject(DealAlerts);

  readonly data = signal<AppData>(EMPTY_DATA);
  readonly now = signal(new Date());
  /** set when a new salary month started since the last visit */
  readonly newCycle = signal(false);

  readonly today = computed(() => dayKey(this.now()));
  readonly plan = computed(() => this.data().plan);
  readonly snapshot = computed<Snapshot | null>(() => {
    const plan = this.plan();
    return plan ? computeSnapshot(plan, this.data().expenses, this.today(), this.data().moves) : null;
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
      data = { ...data, roundUp: { ...EMPTY_DATA.roundUp, ...data.roundUp }, alerts: { ...EMPTY_DATA.alerts, ...data.alerts } };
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
    this.publishAlerts();
  }

  /** Called every minute and when the app comes back: moves to a new day or salary month. */
  async checkDay(): Promise<void> {
    const before = this.today();
    this.now.set(new Date());
    const rolled = rollover(this.data(), this.today());
    if (rolled !== this.data()) {
      this.newCycle.set(true);
      await this.commit(this.shareSavings(rolled));
    } else if (before !== this.today()) {
      this.publishWidget();
    }
  }

  async savePlan(plan: Plan): Promise<void> {
    await this.commit({ ...this.data(), plan });
  }

  /**
   * A new salary arrived before the planned payday: close the current month and count again
   * from the day it arrived (budget.ts startNewSalary), then share the new savings.
   */
  async newSalary(input: NewSalary): Promise<boolean> {
    const before = this.data();
    const next = startNewSalary(before, input);
    if (next === before) return false;
    if (input.start !== before.plan?.cycleStart) this.newCycle.set(true);
    await this.commit(this.shareSavings(next));
    return true;
  }

  async setLang(lang: Lang): Promise<void> {
    this.i18n.setLang(lang);
    await this.commit({ ...this.data(), lang });
  }

  /**
   * Salary day: share the money set aside between the season funds and the goals (goals.ts),
   * as moves dated the first day of the new salary month.
   */
  private shareSavings(data: AppData): AppData {
    if (!data.plan) return data;
    const day = data.plan.cycleStart;
    if (data.moves.some((m) => m.source === 'plan' && m.day === day)) return data;
    const funds = fundsOf(data, day);
    if (funds.length === 0) return data;
    const plans = planFunds(funds, savingsOf(data.plan), day);
    const moves: GoalMove[] = plans
      .filter((p) => p.nextShare > 0)
      .map((p) => ({ id: crypto.randomUUID(), fundId: p.id, amount: p.nextShare, day, source: 'plan', fromBudget: false }));
    return { ...data, moves: [...data.moves, ...moves] };
  }

  async addGoal(goal: Omit<Goal, 'id' | 'createdAt'>, alreadySaved = 0): Promise<Goal> {
    const created: Goal = { ...goal, id: crypto.randomUUID(), createdAt: this.today() };
    const moves = alreadySaved > 0 ? [this.move(created.id, alreadySaved, 'manual', false)] : [];
    await this.commit({ ...this.data(), goals: [...this.data().goals, created], moves: [...this.data().moves, ...moves] });
    return created;
  }

  async updateGoal(goal: Goal): Promise<void> {
    await this.commit({ ...this.data(), goals: this.data().goals.map((g) => (g.id === goal.id ? goal : g)) });
  }

  async removeGoal(id: string): Promise<void> {
    const d = this.data();
    await this.commit({
      ...d,
      goals: d.goals.filter((g) => g.id !== id),
      moves: d.moves.filter((m) => m.fundId !== id),
      roundUp: d.roundUp.fundId === id ? { on: false, fundId: null } : d.roundUp,
    });
  }

  /** Move goal `id` one place up or down: the order decides which goal is finished first. */
  async moveGoal(id: string, by: -1 | 1): Promise<void> {
    const goals = [...this.data().goals];
    const i = goals.findIndex((g) => g.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= goals.length) return;
    [goals[i], goals[j]] = [goals[j], goals[i]];
    await this.commit({ ...this.data(), goals });
  }

  async putAside(fundId: string, amount: number, source: GoalMove['source'], fromBudget: boolean): Promise<void> {
    if (amount <= 0) return;
    await this.commit({ ...this.data(), moves: [...this.data().moves, this.move(fundId, amount, source, fromBudget)] });
  }

  async setSeason(id: SeasonId, change: Partial<SeasonFund>): Promise<void> {
    const seasons = [...this.data().seasons];
    const i = seasons.findIndex((x) => x.id === id);
    const next = { ...(i >= 0 ? seasons[i] : { id, on: false, target: 0 }), ...change };
    if (i >= 0) seasons[i] = next;
    else seasons.push(next);
    await this.commit({ ...this.data(), seasons });
  }

  async setRoundUp(roundUp: RoundUp): Promise<void> {
    await this.commit({ ...this.data(), roundUp });
  }

  /** Keeps each goal's cheapest matching deal (from today's deals list). */
  async watchDeals(products: ProductDeal[]): Promise<void> {
    const today = this.today();
    let changed = false;
    const goals = this.data().goals.map((g) => {
      if (!g.watch || g.done) return g;
      const hit = cheapestMatch(g.watch, products);
      if (!hit) return g;
      const stale = !g.best || g.best.day < addDaysKey(today, -30);
      if (!stale && g.best && hit.price >= g.best.price) return g;
      changed = true;
      return { ...g, best: { price: hit.price, name: hit.name, url: hit.url, day: today } };
    });
    if (changed) await this.commit({ ...this.data(), goals });
  }

  /**
   * Adds a product to "Ma liste". Returns false (and changes nothing) when the words are too
   * short to search, already listed, or the list is full.
   */
  async addWatch(words: string): Promise<boolean> {
    const text = words.replace(/\s+/g, ' ').trim().slice(0, MAX_WORDS_LENGTH);
    const list = this.data().watchlist;
    if (!isSearchable(text) || isListed(text, list) || list.length >= MAX_ITEMS) return false;
    const item = { id: crypto.randomUUID(), words: text, addedAt: this.today() };
    await this.commit({ ...this.data(), watchlist: [...list, item] });
    return true;
  }

  async removeWatch(id: string): Promise<void> {
    await this.commit({ ...this.data(), watchlist: this.data().watchlist.filter((i) => i.id !== id) });
  }

  async setAlerts(alerts: AlertSettings): Promise<void> {
    await this.commit({ ...this.data(), alerts });
  }

  private move(fundId: string, amount: number, source: GoalMove['source'], fromBudget: boolean): GoalMove {
    return { id: crypto.randomUUID(), fundId, amount: round3(amount), day: this.today(), source, fromBudget };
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
    const moves = [...this.data().moves];
    const ru = this.data().roundUp;
    const extra = roundUpOf(expense.amount);
    if (ru.on && ru.fundId && extra > 0 && expense.day === this.today()) moves.push(this.move(ru.fundId, extra, 'roundup', true));
    await this.commit({ ...this.data(), expenses: [...this.data().expenses, expense], moves });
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
    this.publishAlerts();
  }

  /** The list and the notification settings, with their texts, for the Android side. */
  private publishAlerts(): void {
    const { watchlist, alerts } = this.data();
    const i = this.i18n;
    this.alerts.configure({
      on: alerts.on,
      time: alerts.time,
      items: watchlist.map((w) => w.words),
      dealsUrl: DEALS_URL,
      decimalSep: i.lang() === 'en' ? '.' : ',',
      stores: storeNames(),
      texts: {
        title: i.t('alerts.nTitle'),
        titleOne: i.t('alerts.nTitleOne'),
        more: i.t('alerts.nMore'),
        line: i.t('alerts.nLine', { name: '{name}', store: '{store}', price: '{price}', cur: i.currency }),
        lineOff: i.t('alerts.nLineOff', { name: '{name}', store: '{store}', price: '{price}', cur: i.currency, pct: '{pct}' }),
        testEmpty: i.t('alerts.nTestEmpty'),
        channel: i.t('alerts.channel'),
        channelNote: i.t('alerts.channelNote'),
      },
    });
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

/**
 * The funds to share savings between: the season funds switched on (deadline = the season's
 * start) and the open goals, in the user's order.
 */
export function fundsOf(data: AppData, today: string): { id: string; target: number; saved: number; deadline?: string }[] {
  const seasons = data.seasons
    .filter((x) => x.on && x.target > 0)
    .map((x) => seasonView(x, data.moves, today))
    .filter((v) => !v.now)
    .map((v) => ({ id: `season:${v.id}`, target: v.target, saved: v.saved, deadline: v.start }));
  const goals = data.goals
    .filter((g) => !g.done)
    .map((g) => ({
      id: g.id,
      target: g.target,
      saved: round3(data.moves.filter((m) => m.fundId === g.id).reduce((s, m) => s + m.amount, 0)),
      deadline: g.deadline,
    }));
  return [...seasons, ...goals];
}
