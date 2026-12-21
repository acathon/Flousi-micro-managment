import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { IonContent, IonFooter } from '@ionic/angular';
import { Companion } from '../core/companion';
import { isValidDayKey } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { parseAmount } from '../core/money';
import { GOAL_KINDS, GoalKind } from '../core/models';
import { GOAL_ICONS, Icon, IconName } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';
import { successFeedback } from '../core/haptics';

/** One goal: create it, see its plan (date, monthly share, where to cut), add money, watch its price. */
@Component({
  selector: 'app-goal',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/goals" [attr.aria-label]="i.t('coach.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <h1>{{ view() && !editing() ? view()!.goal.name : isNew() ? i.t('goal.newTitle') : i.t('goal.editTitle') }}</h1>
        </header>
        </div>
        <div class="sheet kit-sheet">

        @if (editing()) {
          <form class="form" (submit)="$event.preventDefault(); save()" novalidate>
            <label class="field">
              {{ i.t('goal.name') }}
              <span class="field-box"><input [value]="name()" (input)="name.set(value($event))" [placeholder]="i.t('goal.namePh')" maxlength="40" /></span>
            </label>
            <div class="chips" role="radiogroup" [attr.aria-label]="i.t('goal.kind')">
              @for (k of kinds; track k) {
                <button type="button" class="chip brand" role="radio" [attr.aria-checked]="kind() === k" (click)="kind.set(k)"><app-icon [name]="icon(k)" [size]="18" />{{ i.t(kindKey(k)) }}</button>
              }
            </div>
            <div class="field-row">
              <label class="field">
                {{ i.t('goal.price') }}
                <span class="field-box"><input class="big num" inputmode="decimal" [value]="price()" (input)="price.set(value($event))" placeholder="1500" /><span class="unit">{{ i.currency }}</span></span>
              </label>
              @if (isNew()) {
                <label class="field">
                  {{ i.t('goal.already') }}
                  <span class="field-box"><input class="big num" inputmode="decimal" [value]="already()" (input)="already.set(value($event))" placeholder="0" /><span class="unit">{{ i.currency }}</span></span>
                </label>
              }
            </div>
            <label class="field">
              {{ i.t('goal.deadline') }}
              <span class="field-box"><input type="date" [min]="store.today()" [value]="deadline()" (change)="deadline.set(value($event))" /></span>
              <span class="small muted" style="font-weight: 400">{{ i.t('goal.deadlineNote') }}</span>
            </label>
            <label class="field">
              {{ i.t('goal.watch') }}
              <span class="field-box"><input [value]="watch()" (input)="watch.set(value($event))" [placeholder]="i.t('goal.watchPh')" maxlength="40" /></span>
              <span class="small muted" style="font-weight: 400">{{ i.t('goal.watchNote') }}</span>
            </label>
            @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
            <button class="btn btn-primary" style="flex: none" type="submit">{{ isNew() ? i.t('goal.create') : i.t('setup.save') }}</button>
            @if (!isNew()) { <button class="btn btn-ghost" style="flex: none" type="button" (click)="editing.set(false)">{{ i.t('set.cancel') }}</button> }
          </form>
        } @else if (view(); as g) {
          <section class="card hero goal-hero">
            <span class="goal-hero-top">
              <span class="goal-hero-ico"><app-icon [name]="icon(g.goal.kind)" [size]="22" /></span>
              <span class="row-text">
                <span class="num" style="font-size: 30px; font-weight: 700; letter-spacing: -0.5px">{{ i.dinars(g.saved) }} <small class="hero-muted" style="font-size: 15px">/ {{ i.dinars(g.goal.target) }} {{ i.currency }}</small></span>
              </span>
              <span class="num" style="font-size: 22px; font-weight: 700">{{ pct(g.progress) }} %</span>
            </span>
            <span class="progress on-brand"><i [style.width.%]="g.progress * 100"></i></span>
            <span class="small hero-muted">{{ etaLine() }}</span>
          </section>

          @if (!g.goal.done && g.progress < 1) {
            <section class="card" [attr.aria-label]="i.t('goal.planTitle')">
              <h2>{{ i.t('goal.planTitle') }}</h2>
              <div class="facts">
                <div class="fact"><span class="muted">{{ i.t('goal.left') }}</span><span class="num strong">{{ i.dinars(g.plan?.remaining ?? 0) }} {{ i.currency }}</span></div>
                <div class="fact"><span class="muted">{{ i.t('goal.nextPay', { date: i.shortDate(c.nextPayday()) }) }}</span>@if (g.plan?.nextShare) { <span class="num strong">+{{ i.dinars(g.plan!.nextShare) }} {{ i.currency }}</span> } @else { <span class="muted">{{ i.t('goal.afterOthers') }}</span> }</div>
                @if (g.goal.deadline) {
                  <div class="fact"><span class="muted">{{ i.t('goal.by') }}</span><span class="strong">{{ i.shortDate(g.goal.deadline) }}</span></div>
                }
              </div>
              @if (g.plan?.late) { <p class="tip warn-tip" style="margin: 0"><app-icon name="flame" [size]="18" />{{ i.t('goal.lateTip') }}</p> }
              @if (c.cuts().length) {
                <div class="divided" style="display: flex; flex-direction: column; gap: 8px">
                  <b style="color: var(--ink)">{{ i.t('goal.cutsTitle') }}</b>
                  @for (cut of c.cuts(); track cut.category) {
                    <div class="fact"><span>{{ i.t(catKey(cut.category)) }} <span class="muted">({{ i.t('goal.usual', { n: i.dinars(cut.usual) }) }})</span></span><span class="num strong good">−{{ cut.perMonth }} {{ i.currency }}</span></div>
                  }
                  @if (etaCuts(); as e) { <span>{{ i.t('goal.withCuts', { date: i.monthYear(e) }) }}</span> }
                  <span class="muted">{{ i.t('goal.cutsNote') }}</span>
                </div>
              }
            </section>
          }

          @if (g.goal.best; as b) {
            <section class="card" [attr.aria-label]="i.t('goal.watchTitle')">
              <h2 style="display: flex; gap: 8px; align-items: center"><app-icon name="eye" />{{ i.t('goal.watchTitle') }}</h2>
              <span>{{ b.name }}</span>
              <span class="card-row"><span class="num" style="font-size: 22px; font-weight: 700">{{ i.money(b.price) }} {{ i.currency }}</span><span class="small muted">{{ i.t('goal.seenOn', { date: i.shortDate(b.day) }) }}</span></span>
              @if (b.price < g.goal.target) { <span class="status ok">{{ i.t('goal.cheaper', { n: i.dinars(g.goal.target - b.price) }) }}</span> }
              <button class="btn btn-outline" style="flex: none" (click)="open(b.url)">{{ i.t('catalogue.openSite') }}</button>
            </section>
          } @else if (g.goal.watch) {
            <p class="small muted" style="margin: 0 4px; display: flex; gap: 8px"><app-icon name="eye" [size]="16" />{{ i.t('goal.watching', { w: g.goal.watch }) }}</p>
          }

          @if (!g.goal.done) {
            <section class="card" [attr.aria-label]="i.t('goal.addMoney')">
              <h2>{{ i.t('goal.addMoney') }}</h2>
              <div class="field-row" style="align-items: center">
                <span class="field-box" style="min-height: 50px"><input class="num" inputmode="decimal" [value]="adding()" (input)="adding.set(value($event))" placeholder="50" [attr.aria-label]="i.t('goal.addMoney')" /><span class="unit">{{ i.currency }}</span></span>
                <button class="btn btn-primary" style="flex: none; padding: 0 18px" (click)="add()" [disabled]="!addAmount()">{{ i.t('action.add') }}</button>
              </div>
              <span class="small muted">{{ i.t('goal.addNote') }}</span>
            </section>
          }

          <div class="actions">
            <button class="btn btn-outline" (click)="startEdit()"><app-icon name="pencil" [size]="18" />{{ i.t('edit') }}</button>
            @if (!g.goal.done) {
              <button class="btn btn-dark" (click)="markDone(true)"><app-icon name="check" [size]="18" />{{ i.t('goal.bought') }}</button>
            } @else {
              <button class="btn btn-outline" (click)="markDone(false)">{{ i.t('goal.reopen') }}</button>
            }
          </div>
          @if (!confirming()) {
            <button class="btn btn-ghost" style="flex: none; color: var(--careful)" (click)="confirming.set(true)">{{ i.t('goal.delete') }}</button>
          } @else {
            <section class="card" role="alertdialog" [attr.aria-label]="i.t('goal.delete')">
              <p style="margin: 0">{{ i.t('goal.deleteConfirm') }}</p>
              <div class="actions">
                <button class="btn btn-outline" (click)="confirming.set(false)">{{ i.t('set.cancel') }}</button>
                <button class="btn btn-danger" (click)="remove()">{{ i.t('set.confirm') }}</button>
              </div>
            </section>
          }
        } @else {
          <p class="empty">{{ i.t('goal.missing') }}</p>
        }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="goals" /></ion-footer>
  `,
})
export class GoalPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly c = inject(Companion);
  private readonly router = inject(Router);
  private readonly routeId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? 'new';
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  /** set once a new goal is saved, if the router keeps this page for the goal's own address */
  private readonly createdId = signal<string | null>(null);
  private readonly id = computed(() => this.createdId() ?? this.routeId);

  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly kinds = GOAL_KINDS;
  protected readonly editing = signal(this.routeId === 'new');
  protected readonly confirming = signal(false);

  protected readonly name = signal(this.query.get('name') ?? '');
  protected readonly kind = signal<GoalKind>((this.query.get('kind') as GoalKind) ?? 'other');
  protected readonly price = signal(this.query.get('price') ?? '');
  protected readonly already = signal('');
  protected readonly deadline = signal('');
  protected readonly watch = signal('');
  protected readonly error = signal('');
  protected readonly adding = signal('');
  protected readonly addAmount = computed(() => parseAmount(this.adding()));

  protected readonly view = computed(() => this.c.goals().find((g) => g.goal.id === this.id()) ?? null);
  protected readonly etaCuts = computed(() => {
    const v = this.view();
    const e = v ? this.c.etaWithCuts(v.goal.id) : null;
    return e && v?.plan?.eta && e < v.plan.eta ? e : null;
  });

  protected readonly etaLine = computed(() => {
    const g = this.view();
    if (!g) return '';
    if (g.goal.done) return this.i.t('goal.doneTag');
    if (g.progress >= 1) return this.i.t('goal.reached');
    const eta = g.plan?.eta;
    if (!eta) return this.i.t('goal.noEta');
    const n = this.c.monthsTo(eta);
    return this.i.t(g.plan?.late ? 'goal.lateLong' : 'goal.readyLong', { date: this.i.monthYear(eta), n });
  });

  protected value(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected icon(kind: string): IconName {
    return GOAL_ICONS[kind] ?? 'target';
  }

  protected kindKey(k: GoalKind): Key {
    return `goal.kind.${k}` as Key;
  }

  protected catKey(id: string): Key {
    return `cat.${id}` as Key;
  }

  protected pct(p: number): number {
    return Math.floor(p * 100);
  }

  protected startEdit(): void {
    const g = this.view()?.goal;
    if (!g) return;
    this.name.set(g.name);
    this.kind.set(g.kind);
    this.price.set(String(g.target));
    this.deadline.set(g.deadline ?? '');
    this.watch.set(g.watch ?? '');
    this.editing.set(true);
  }

  protected async save(): Promise<void> {
    const name = this.name().trim();
    const target = parseAmount(this.price());
    const deadline = this.deadline();
    if (!name) return this.error.set(this.i.t('goal.errorName'));
    if (!target) return this.error.set(this.i.t('goal.errorPrice'));
    if (deadline && (!isValidDayKey(deadline) || deadline <= this.store.today())) return this.error.set(this.i.t('goal.errorDate'));
    this.error.set('');
    const fields = { name, kind: this.kind(), target, deadline: deadline || undefined, watch: this.watch().trim() || undefined };
    if (this.isNew()) {
      const g = await this.store.addGoal(fields, parseAmount(this.already()) ?? 0);
      this.createdId.set(g.id);
      this.editing.set(false);
      await this.router.navigate(['/goals', g.id], { replaceUrl: true });
    } else {
      const g = this.view()!.goal;
      const watchChanged = (g.watch ?? '') !== (fields.watch ?? '');
      await this.store.updateGoal({ ...g, ...fields, best: watchChanged ? undefined : g.best });
      this.editing.set(false);
    }
  }

  protected async add(): Promise<void> {
    const n = this.addAmount();
    if (!n) return;
    await this.store.putAside(this.id(), n, 'manual', false);
    this.adding.set('');
  }

  protected async markDone(done: boolean): Promise<void> {
    const g = this.view()?.goal;
    if (g) await this.store.updateGoal({ ...g, done });
    if (g && done) successFeedback();
  }

  protected async remove(): Promise<void> {
    await this.store.removeGoal(this.id());
    await this.router.navigateByUrl('/goals', { replaceUrl: true });
  }

  protected async open(url: string): Promise<void> {
    await Browser.open({ url });
  }
}
