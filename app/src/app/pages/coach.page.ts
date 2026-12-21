import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Companion } from '../core/companion';
import { Coach } from '../core/coach';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

/** Coach: streak, what the numbers show, and one small challenge for today. All computed on the phone. */
@Component({
  selector: 'app-coach',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/today" [attr.aria-label]="i.t('coach.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <div class="greet">
            <h1>{{ i.t('coach.title') }}</h1>
            <small>{{ i.t('coach.subtitle') }}</small>
          </div>
        </header>
        </div>
        <div class="sheet kit-sheet">

        @if (coach.report(); as r) {
          <section class="card hero" [attr.aria-label]="i.t('coach.streakTitle')">
            <span class="small muted" style="z-index: 1">{{ i.t('coach.streakTitle') }}</span>
            <div style="display: flex; align-items: baseline; gap: 10px; z-index: 1">
              <span class="big-stat num">{{ r.streakCount }}</span>
              <span style="font-size: 15px; font-weight: 600">{{ r.streakCount === 1 ? i.t('coach.streakOne') : i.t('coach.streakDays') }}</span>
              <app-icon name="flame" [size]="26" [weight]="2.2" style="color: var(--night); margin-inline-start: auto" />
            </div>
            <div class="streak" role="img" [attr.aria-label]="streakLabel()" style="z-index: 1">
              @for (d of r.streak; track d.day) {
                <i [class.on]="d.state === 'on'" [class.miss]="d.state === 'miss'"
                   [style.outline]="d.state === 'today' ? '2px solid #fff' : null">{{ d.state === 'today' ? i.t('week.today') : i.weekday(d.day) }}</i>
              }
            </div>
            <span class="small hero-muted" style="z-index: 1">{{ r.streakCount > 0 ? i.t('coach.streakGo', { n: i.dinars(baseDaily()) }) : i.t('coach.streakZero', { n: i.dinars(baseDaily()) }) }}</span>
          </section>

          @if (r.challenge; as c) {
            <section class="card challenge" [attr.aria-label]="i.t('coach.challengeTitle')">
              <div class="insight">
                <span class="ico brand"><app-icon name="target" [weight]="2.2" /></span>
                <span>
                  <b>{{ i.t('coach.challengeTitle') }}</b>
                  <p><strong>{{ i.t('coach.challengeText', { cap: i.dinars(c.cap) }) }}</strong> {{ i.t('coach.challengeGain', { n: i.money(c.gain) }) }}</p>
                </span>
              </div>
              @if (comp.main(); as g) {
                @if (lockedToday()) {
                  <p class="small muted" style="margin: 0">{{ i.t('coach.locked', { goal: g.goal.name }) }}</p>
                } @else if (c.gain >= 1) {
                  <button class="btn btn-outline lock-btn" type="button" (click)="lock(g.goal.id, c.gain)">
                    <app-icon name="piggy" [size]="18" />{{ i.t('coach.lock', { n: i.dinars(c.gain), goal: g.goal.name }) }}
                  </button>
                }
              }
            </section>
          }

          <section class="card" [attr.aria-label]="i.t('coach.insightsTitle')">
            <h2>{{ i.t('coach.insightsTitle') }}</h2>
            @for (x of coach.insights(); track x.title) {
              <div class="insight">
                <span [class]="'ico ' + x.tone"><app-icon [name]="x.icon" [weight]="2.2" /></span>
                <span>
                  <b>{{ x.title }}</b>
                  <p>{{ x.text }}</p>
                </span>
              </div>
            }
          </section>

          <a class="card" routerLink="/assistant" style="text-decoration: none; color: inherit">
            <div class="insight">
              <span class="ico blue"><app-icon name="spark" [weight]="2.2" /></span>
              <span>
                <b>{{ i.t('ai.coachLink') }}</b>
                <p>{{ i.t('ai.coachLinkSub') }}</p>
              </span>
            </div>
          </a>

          <p class="small muted" style="display: flex; gap: 8px; align-items: flex-start; margin: 0 4px; line-height: 18px">
            <app-icon name="lock" [size]="16" style="margin-top: 1px" />{{ i.t('coach.privacy') }}
          </p>
        }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="today" /></ion-footer>
  `,
})
export class CoachPage {
  protected readonly coach = inject(Coach);
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly comp = inject(Companion);
  protected readonly lockedToday = computed(() =>
    this.store.data().moves.some((m) => m.source === 'challenge' && m.day === this.store.today()),
  );

  protected lock(goalId: string, gain: number): void {
    this.store.putAside(goalId, Math.floor(gain), 'challenge', true);
  }

  protected readonly baseDaily = computed(() => this.store.snapshot()?.baseDaily ?? 0);

  protected readonly streakLabel = computed(() => {
    const r = this.coach.report();
    if (!r) return '';
    return r.streak.map((d) => `${this.i.weekday(d.day)} ${d.state === 'on' ? '✓' : d.state === 'miss' ? '✗' : ''}`).join(', ');
  });
}
