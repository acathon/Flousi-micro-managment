import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { Assistant } from '../core/assistant.service';
import { GeminiError } from '../core/gemini';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

/**
 * Ask Gemini about the budget, with the user's own key.
 * Styled after the finance kit used for the redesign (full green header, rounded sheet, pill
 * suggestions). Colours are local to this page so it looks right before and after the redesign;
 * once the kit tokens are in styles.scss, swap the hex values below for them.
 */
@Component({
  selector: 'app-assistant',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      --k-green: #00d09e;
      --k-green-light: #dff7e2;
      --k-ground: #f1fff3;
      --k-ink: #093030;
      --k-dark: #052224;
      --k-blue: #0068ff;
    }
    ion-content {
      --background: var(--k-green);
    }
    .head {
      padding: calc(16px + var(--ion-safe-area-top, 0px)) 20px 28px;
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--k-ink);
      max-width: 560px;
      margin: 0 auto;
    }
    .head h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 700;
    }
    .head small {
      display: block;
      font-size: 13px;
      font-weight: 500;
      opacity: 0.8;
    }
    .head .round {
      width: 44px;
      height: 44px;
      border-radius: 22px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(255, 255, 255, 0.35);
      color: var(--k-ink);
      flex: none;
    }
    .head .clear {
      margin-inline-start: auto;
      border: 0;
      font: 600 13px var(--ion-font-family);
      padding: 0 14px;
      width: auto;
    }
    .sheet {
      background: var(--k-ground);
      border-radius: 48px 48px 0 0;
      min-height: calc(100% - 100px);
      padding: 26px 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      color: var(--k-ink);
    }
    .inner {
      max-width: 520px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .block {
      background: #fff;
      border-radius: 22px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .block p {
      margin: 0;
      line-height: 20px;
    }
    .pills {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .pill {
      border: 0;
      border-radius: 999px;
      padding: 10px 14px;
      background: var(--k-green-light);
      color: var(--k-ink);
      font: 500 14px var(--ion-font-family);
      cursor: pointer;
      text-align: start;
    }
    .pill:disabled {
      opacity: 0.5;
    }
    .msg {
      max-width: 88%;
      padding: 12px 14px;
      border-radius: 20px;
      line-height: 21px;
      white-space: pre-wrap;
      font-size: 15px;
    }
    .msg.user {
      align-self: flex-end;
      background: var(--k-green);
      border-end-end-radius: 6px;
    }
    .msg.model {
      align-self: flex-start;
      background: #fff;
      border-end-start-radius: 6px;
    }
    .msg.wait {
      opacity: 0.7;
      font-style: italic;
    }
    .ask {
      display: flex;
      gap: 8px;
      align-items: flex-end;
      background: #fff;
      border-radius: 26px;
      padding: 6px 6px 6px 16px;
    }
    .ask textarea {
      flex: 1;
      border: 0;
      outline: 0;
      resize: none;
      background: transparent;
      font: 15px/21px var(--ion-font-family);
      color: var(--k-ink);
      padding: 9px 0;
      max-height: 120px;
    }
    .send {
      width: 44px;
      height: 44px;
      border-radius: 22px;
      border: 0;
      background: var(--k-dark);
      color: #fff;
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .send:disabled {
      opacity: 0.4;
    }
    .error {
      margin: 0;
      padding: 10px 14px;
      border-radius: 16px;
      background: #ffe3e8;
      color: #b4233f;
      font-size: 14px;
    }
    .cta {
      align-self: flex-start;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 12px 18px;
      border-radius: 999px;
      background: var(--k-dark);
      color: #fff;
      text-decoration: none;
      font-weight: 600;
      font-size: 14px;
    }
    details {
      font-size: 13px;
      line-height: 19px;
    }
    summary {
      cursor: pointer;
      font-weight: 600;
      display: flex;
      gap: 6px;
      align-items: center;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    details p {
      margin: 8px 0 0;
    }
    pre {
      margin: 8px 0 0;
      padding: 10px;
      border-radius: 12px;
      background: var(--k-green-light);
      font-size: 11px;
      line-height: 15px;
      white-space: pre-wrap;
      word-break: break-word;
      direction: ltr;
      text-align: left;
      max-height: 220px;
      overflow: auto;
    }
  `,
  template: `
    <ion-content>
      <header class="head">
        <a class="round" routerLink="/coach" [attr.aria-label]="i.t('coach.back')"
          ><app-icon name="back" [flip]="true" [weight]="2.2"
        /></a>
        <div>
          <h1>{{ i.t('ai.title') }}</h1>
          <small>{{ i.t('ai.subtitle') }}</small>
        </div>
        @if (ai.turns().length > 0) {
          <button class="round clear" type="button" (click)="ai.clear()">
            {{ i.t('ai.clear') }}
          </button>
        }
      </header>

      <div class="sheet">
        <div class="inner">
          @if (!ai.hasKey()) {
            <section class="block">
              <b>{{ i.t('ai.noKey.t') }}</b>
              <p>{{ i.t('ai.noKey.p') }}</p>
              <a class="cta" routerLink="/settings" fragment="ai"
                ><app-icon name="lock" [size]="18" />{{ i.t('ai.noKey.btn') }}</a
              >
            </section>
          } @else {
            @if (ai.turns().length === 0) {
              <section class="block">
                <p>{{ i.t('ai.hello') }}</p>
                <div class="pills">
                  @for (q of suggestions; track q) {
                    <button
                      class="pill"
                      type="button"
                      [disabled]="ai.busy()"
                      (click)="send(i.t(q))"
                    >
                      {{ i.t(q) }}
                    </button>
                  }
                </div>
              </section>
            }

            @for (t of ai.turns(); track $index) {
              <div
                class="msg"
                [class.user]="t.role === 'user'"
                [class.model]="t.role === 'model'"
                dir="auto"
              >
                {{ t.text }}
              </div>
            }
            @if (ai.busy()) {
              <div class="msg model wait" aria-live="polite">{{ i.t('ai.thinking') }}</div>
            }
            @if (error(); as e) {
              <p class="error" role="alert">{{ e }}</p>
            }

            <form class="ask" (submit)="$event.preventDefault(); send(question())">
              <textarea
                #box
                rows="1"
                [attr.aria-label]="i.t('ai.placeholder')"
                [placeholder]="i.t('ai.placeholder')"
                dir="auto"
                [value]="question()"
                (input)="question.set(value($event))"
                maxlength="500"
                (keydown.enter)="$event.preventDefault(); send(question())"
              ></textarea>
              <button
                class="send"
                type="submit"
                [disabled]="!canSend()"
                [attr.aria-label]="i.t('ai.send')"
              >
                <app-icon name="chevron" [flip]="true" [weight]="2.4" />
              </button>
            </form>
          }

          <section class="block">
            <details>
              <summary><app-icon name="eye" [size]="16" />{{ i.t('ai.sent.t') }}</summary>
              <p>{{ i.t('ai.sent.p') }}</p>
              <p>{{ i.t('ai.sent.free') }}</p>
              <pre>{{ preview() }}</pre>
            </details>
          </section>
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="none" /></ion-footer>
  `,
})
export class AssistantPage {
  protected readonly ai = inject(Assistant);
  protected readonly i = inject(I18n);
  protected readonly question = signal('');
  protected readonly error = signal('');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  protected readonly suggestions: Key[] = ['ai.q.today', 'ai.q.month', 'ai.q.cut', 'ai.q.goal'];
  protected readonly canSend = computed(() => !this.ai.busy() && this.question().trim().length > 0);
  protected readonly preview = computed(() => JSON.stringify(this.ai.context(), null, 1));

  constructor() {
    this.ai.load();
  }

  protected value(event: Event): string {
    return (event.target as HTMLTextAreaElement).value;
  }

  protected async send(text: string): Promise<void> {
    if (!text.trim() || this.ai.busy()) return;
    this.error.set('');
    this.question.set('');
    try {
      await this.ai.ask(text);
    } catch (err) {
      const kind = err instanceof GeminiError ? err.kind : 'other';
      this.error.set(this.i.t(`ai.err.${kind}` as Key));
      this.question.set(text);
      this.box()?.nativeElement.focus();
    }
  }
}
