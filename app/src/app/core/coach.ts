import { computed, inject, Injectable } from '@angular/core';
import { coachReport, Insight } from './coach-rules';
import { FlousiStore } from './flousi.store';
import { I18n } from './i18n.service';
import { Key } from './i18n/fr';
import { IconName } from '../shared/icon';

export interface InsightView {
  icon: IconName;
  tone: 'brand' | 'blue' | 'violet' | 'over';
  title: string;
  text: string;
}

/** Words the Coach rules for the screen, in the user's language. */
@Injectable({ providedIn: 'root' })
export class Coach {
  private readonly store = inject(FlousiStore);
  private readonly i = inject(I18n);

  readonly report = computed(() => {
    const plan = this.store.plan();
    const snap = this.store.snapshot();
    return plan && snap ? coachReport(plan, this.store.data().expenses, this.store.today(), snap) : null;
  });

  readonly insights = computed<InsightView[]>(() => (this.report()?.insights ?? []).map((x) => this.view(x)));

  /** One line for the Today screen. */
  readonly headline = computed(() => {
    const r = this.report();
    const s = this.store.snapshot();
    if (!r || !s) return '';
    if (s.projection < 0) return this.i.t('coach.headlineOver', { n: this.i.dinars(-s.projection) });
    if (r.streakCount >= 2) return this.i.t('coach.headlineStreak', { n: r.streakCount });
    return this.i.t('coach.headlineProjection', { n: this.i.dinars(s.projection) });
  });

  private view(x: Insight): InsightView {
    const i = this.i;
    switch (x.kind) {
      case 'projection':
        return { icon: 'trend', tone: 'blue', title: i.t('coach.projection.t'), text: i.t('coach.projection.p', { n: i.dinars(x.amount) }) };
      case 'overshoot':
        return { icon: 'flame', tone: 'over', title: i.t('coach.overshoot.t'), text: i.t('coach.overshoot.p', { n: i.dinars(x.amount), d: i.money(x.perDay) }) };
      case 'topCategory': {
        const cat = i.t(`cat.${x.id}` as Key);
        return { icon: 'target', tone: 'brand', title: i.t('coach.top.t', { cat }), text: i.t('coach.top.p', { pct: x.share, n: i.dinars(x.amount) }) };
      }
      case 'weekTrend': {
        const up = x.change >= 0;
        const params = { pct: Math.abs(x.change), a: i.dinars(x.thisWeek), b: i.dinars(x.lastWeek) };
        return up
          ? { icon: 'trend', tone: 'over', title: i.t('coach.trendUp.t'), text: i.t('coach.trendUp.p', params) }
          : { icon: 'trendDown', tone: 'blue', title: i.t('coach.trendDown.t'), text: i.t('coach.trendDown.p', params) };
      }
      case 'busyDay': {
        const day = i.weekdayLong(x.weekday);
        return { icon: 'calendar', tone: 'violet', title: i.t('coach.busy.t', { day: day.charAt(0).toUpperCase() + day.slice(1) }), text: i.t('coach.busy.p', { n: i.dinars(x.average) }) };
      }
      case 'unusual': {
        const cat = i.t(`cat.${x.id}` as Key);
        return { icon: 'flame', tone: 'over', title: i.t('coach.unusual.t', { cat }), text: i.t('coach.unusual.p', { a: i.dinars(x.thisWeek), b: i.dinars(x.usual) }) };
      }
      case 'saveMore':
        return { icon: 'piggy', tone: 'blue', title: i.t('coach.save.t'), text: i.t('coach.save.p', { n: i.dinars(x.amount) }) };
    }
  }
}
