import { computed, inject, Injectable } from '@angular/core';
import { savingsOf } from './budget';
import { addMonths } from './dates';
import { fundsOf, FlousiStore } from './flousi.store';
import { FundPlan, planFunds, savedFor, suggestCuts } from './goals';
import { round3 } from './money';
import { Goal, SEASONS, SeasonFund } from './models';
import { seasonView, SeasonView } from './seasons';

export interface GoalView {
  goal: Goal;
  saved: number;
  progress: number;
  plan: FundPlan | null;
}

/** Goals and season funds as the screens show them, recomputed from the store. */
@Injectable({ providedIn: 'root' })
export class Companion {
  private readonly store = inject(FlousiStore);

  /** money set aside each salary day */
  readonly perMonth = computed(() => {
    const plan = this.store.plan();
    return plan ? savingsOf(plan) : 0;
  });

  /** the next salary day, when the next share happens */
  readonly nextPayday = computed(() => this.store.plan()?.nextPayday ?? this.store.today());

  readonly plans = computed(() => {
    const data = this.store.data();
    return planFunds(fundsOf(data, this.store.today()), this.perMonth(), this.nextPayday());
  });

  readonly goals = computed<GoalView[]>(() => {
    const moves = this.store.data().moves;
    const plans = this.plans();
    return this.store.data().goals.map((goal) => {
      const saved = savedFor(goal.id, moves);
      return {
        goal,
        saved,
        progress: goal.target > 0 ? Math.min(1, saved / goal.target) : 0,
        plan: plans.find((p) => p.id === goal.id) ?? null,
      };
    });
  });

  readonly seasons = computed<SeasonView[]>(() => {
    const data = this.store.data();
    const today = this.store.today();
    return SEASONS.map((id) => {
      const fund: SeasonFund = data.seasons.find((x) => x.id === id) ?? { id, on: false, target: 0 };
      return seasonView(fund, data.moves, today);
    }).sort((a, b) => a.start.localeCompare(b.start));
  });

  /** monthly cuts that would help, biggest first */
  readonly cuts = computed(() => suggestCuts(this.store.data().expenses, this.store.today()));

  /** the first open goal: what Today and the round-ups point to */
  readonly main = computed(() => this.goals().find((g) => !g.goal.done) ?? null);

  /**
   * Date goal `id` would be reached if the cuts were made too (all the cuts, added to savings).
   */
  etaWithCuts(id: string): string | null {
    const extra = this.cuts().reduce((s, c) => s + c.perMonth, 0);
    if (extra <= 0) return null;
    const plan = planFunds(fundsOf(this.store.data(), this.store.today()), round3(this.perMonth() + extra), this.nextPayday());
    return plan.find((p) => p.id === id)?.eta ?? null;
  }

  /** "in 7 months" from today to a payday */
  monthsTo(day: string): number {
    let n = 0;
    while (addMonths(this.store.today(), n) < day && n < 240) n++;
    return n;
  }
}
