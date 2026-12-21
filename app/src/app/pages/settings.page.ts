import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Browser } from '@capacitor/browser';
import { IonContent, IonFooter } from '@ionic/angular';
import { Assistant } from '../core/assistant.service';
import { GEMINI_KEY_PAGE, GeminiError } from '../core/gemini';
import { Key } from '../core/i18n/fr';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

@Component({
  selector: 'app-settings',
  imports: [IonContent, IonFooter, RouterLink, TabBar, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/today" [attr.aria-label]="i.t('coach.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <h1>{{ i.t('set.title') }}</h1>
        </header>
        </div>
        <div class="sheet kit-sheet">

        <section class="card" [attr.aria-label]="i.t('set.language')">
          <h2>{{ i.t('set.language') }}</h2>
          <div class="segment" role="radiogroup" [attr.aria-label]="i.t('set.language')">
            <button role="radio" [attr.aria-checked]="i.lang() === 'fr'" (click)="store.setLang('fr')">Français</button>
            <button role="radio" [attr.aria-checked]="i.lang() === 'ar'" (click)="store.setLang('ar')" lang="ar">العربية</button>
            <button role="radio" [attr.aria-checked]="i.lang() === 'en'" (click)="store.setLang('en')">English</button>
          </div>
        </section>

        @if (store.plan(); as plan) {
          <section class="card" [attr.aria-label]="i.t('set.plan')">
            <h2>{{ i.t('set.plan') }}</h2>
            <span class="small muted">{{ i.t('set.planLine', { salary: i.dinars(plan.salary), rate: plan.savingsRate * 100, day: i.shortDate(plan.nextPayday) }) }}</span>
            <a class="btn btn-outline" style="flex: none" routerLink="/setup">{{ i.t('set.edit') }}</a>
            <a class="btn btn-outline" style="flex: none" routerLink="/salary">{{ i.t('set.newSalary') }}</a>
          </section>
          <section class="card" style="flex-direction: row; align-items: center; justify-content: space-between">
            <span style="display: inline-flex; align-items: center; gap: 8px"><app-icon name="piggy" style="color: var(--violet-deep)" />{{ i.t('set.saved') }}</span>
            <span><span class="num good" style="font-size: 20px; font-weight: 700">{{ i.dinars(store.saved()) }}</span> {{ i.currency }}</span>
          </section>
        }

        <section class="card" id="ai" [attr.aria-label]="i.t('set.ai')">
          <h2 style="display: flex; align-items: center; gap: 8px"><app-icon name="spark" />{{ i.t('set.ai') }}</h2>
          @if (!ai.hasKey()) {
            <span class="small muted" style="line-height: 18px">{{ i.t('set.ai.p') }}</span>
            <label class="field">
              {{ i.t('set.ai.label') }}
              <span class="field-box">
                <input type="password" autocomplete="off" autocapitalize="off" spellcheck="false" [value]="keyText()"
                  (input)="keyText.set(value($event))" placeholder="AIza…" />
              </span>
            </label>
            <div class="actions">
              <button class="btn btn-outline" type="button" (click)="openKeyPage()">{{ i.t('set.ai.getKey') }}</button>
              <button class="btn btn-primary" type="button" [disabled]="aiBusy() || !keyText().trim()" (click)="saveKey()">
                {{ aiBusy() ? i.t('set.ai.checking') : i.t('set.ai.save') }}
              </button>
            </div>
          } @else {
            <span class="small">{{ i.t('set.ai.saved', { end: ai.keyHint() }) }}</span>
            <div class="actions">
              <button class="btn btn-outline" type="button" [disabled]="aiBusy()" (click)="testKey()">
                {{ aiBusy() ? i.t('set.ai.checking') : i.t('set.ai.test') }}
              </button>
              <a class="btn btn-primary" routerLink="/assistant">{{ i.t('set.ai.open') }}</a>
            </div>
            <button class="btn btn-ghost" type="button" style="flex: none; color: var(--careful)" (click)="removeKey()">{{ i.t('set.ai.remove') }}</button>
          }
          @if (aiNote(); as n) {
            <span class="small" role="status" [class.good]="aiOk()" [style.color]="aiOk() ? null : 'var(--over)'">{{ n }}</span>
          }
          <span class="tiny muted" style="line-height: 17px">{{ i.t('ai.sent.free') }}</span>
        </section>
        <a class="card" routerLink="/deals" [queryParams]="{ tab: 'list' }" style="flex-direction: row; align-items: center; justify-content: space-between; text-decoration: none; color: inherit">
          <span class="row-text"><b>{{ i.t('set.list') }}</b><small>{{ listLine() }}</small></span>
          <app-icon name="chevron" [flip]="true" />
        </a>

        <section class="card small" style="line-height: 19px; color: var(--ink-2)">
          <p style="margin: 0">{{ i.t('set.widget') }}</p>
          <p style="margin: 0">{{ i.t('set.privacy') }}</p>
          <p style="margin: 0" class="muted">{{ i.t('set.source') }}</p>
        </section>

        @if (!confirming()) {
          <button class="btn btn-ghost" style="flex: none; color: var(--careful)" (click)="confirming.set(true)">{{ i.t('set.reset') }}</button>
        } @else {
          <section class="card" role="alertdialog" [attr.aria-label]="i.t('set.reset')">
            <p style="margin: 0">{{ i.t('set.resetConfirm') }}</p>
            <div class="actions">
              <button class="btn btn-outline" (click)="confirming.set(false)">{{ i.t('set.cancel') }}</button>
              <button class="btn btn-danger" (click)="reset()">{{ i.t('set.confirm') }}</button>
            </div>
          </section>
        }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="none" /></ion-footer>
  `,
})
export class SettingsPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  private readonly router = inject(Router);
  protected readonly confirming = signal(false);
  protected readonly ai = inject(Assistant);
  protected readonly keyText = signal('');
  protected readonly aiBusy = signal(false);
  protected readonly aiNote = signal('');
  protected readonly aiOk = signal(false);

  constructor() {
    this.ai.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async openKeyPage(): Promise<void> {
    await Browser.open({ url: GEMINI_KEY_PAGE });
  }

  protected saveKey(): Promise<void> {
    return this.checkKey(async () => {
      await this.ai.saveKey(this.keyText());
      this.keyText.set('');
    });
  }

  protected testKey(): Promise<void> {
    return this.checkKey(() => this.ai.testKey());
  }

  protected async removeKey(): Promise<void> {
    await this.ai.removeKey();
    this.aiNote.set('');
  }

  private async checkKey(run: () => Promise<void>): Promise<void> {
    this.aiBusy.set(true);
    this.aiNote.set('');
    try {
      await run();
      this.aiOk.set(true);
      this.aiNote.set(this.i.t('set.ai.ok'));
    } catch (err) {
      const kind = err instanceof GeminiError ? err.kind : 'other';
      this.aiOk.set(false);
      this.aiNote.set(this.i.t(`ai.err.${kind}` as Key));
    } finally {
      this.aiBusy.set(false);
    }
  }
  protected readonly listLine = computed(() => {
    const { watchlist, alerts } = this.store.data();
    const n = watchlist.length;
    const count = n === 0 ? this.i.t('set.listEmpty') : n === 1 ? this.i.t('set.listOne') : this.i.t('set.listCount', { n });
    return alerts.on ? `${count} · ${this.i.t('set.listAlert', { time: alerts.time })}` : count;
  });

  protected async reset(): Promise<void> {
    await this.store.reset();
    this.confirming.set(false);
    await this.router.navigateByUrl('/setup', { replaceUrl: true });
  }
}
