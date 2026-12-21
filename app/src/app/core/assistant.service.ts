import { computed, inject, Injectable, signal } from '@angular/core';
import { Companion } from './companion';
import { FlousiStore } from './flousi.store';
import {
  budgetContext,
  BudgetContext,
  cleanKey,
  errorKind,
  GEMINI_BASE,
  GEMINI_MODEL,
  GeminiError,
  generateRequest,
  readAnswer,
  Turn,
} from './gemini';
import { I18n } from './i18n.service';
import { Vault } from './vault';

const KEY_NAME = 'gemini-api-key';

/**
 * The Gemini assistant: the user's own API key (kept by Vault, never in the budget data,
 * never logged) and the questions sent with it. The conversation lives in memory only.
 */
@Injectable({ providedIn: 'root' })
export class Assistant {
  private readonly vault = inject(Vault);
  private readonly store = inject(FlousiStore);
  private readonly comp = inject(Companion);
  private readonly i18n = inject(I18n);

  private key: string | null = null;
  private loaded?: Promise<void>;

  /** a key is saved on this phone */
  readonly hasKey = signal(false);
  /** last 4 characters of the saved key, to recognise it */
  readonly keyHint = signal('');
  readonly turns = signal<Turn[]>([]);
  readonly busy = signal(false);

  /** What would be sent with the next question, for the "what is sent" view. */
  readonly context = computed<BudgetContext | null>(() => {
    const plan = this.store.plan();
    const snap = this.store.snapshot();
    if (!plan || !snap) return null;
    const goals = this.comp.goals().map((g) => ({
      name: g.goal.name,
      kind: g.goal.kind,
      target: g.goal.target,
      saved: g.saved,
      deadline: g.goal.deadline,
      eta: g.plan?.eta ?? null,
      late: g.plan?.late ?? false,
      done: !!g.goal.done,
    }));
    return budgetContext({
      plan,
      snap,
      today: this.store.today(),
      cycle: this.store.cycleExpenses().map((e) => ({ day: e.day, amount: e.amount })),
      history: this.store.data().history,
      goals,
      savedTotal: this.store.saved(),
    });
  });

  /** Reads the saved key once. */
  load(): Promise<void> {
    this.loaded ??= this.vault
      .get(KEY_NAME)
      .then((k) => this.remember(k))
      .catch(() => this.remember(null));
    return this.loaded;
  }

  /** Checks the key with Google (models.get, which uses no generation quota), then saves it. */
  async saveKey(raw: string): Promise<void> {
    const key = cleanKey(raw);
    if (!key) throw new GeminiError('badKey');
    await this.call('GET', `${GEMINI_BASE}/models/${GEMINI_MODEL}`, key);
    await this.vault.set(KEY_NAME, key);
    this.remember(key);
  }

  /** Checks the saved key again. */
  async testKey(): Promise<void> {
    await this.load();
    if (!this.key) throw new GeminiError('badKey');
    await this.call('GET', `${GEMINI_BASE}/models/${GEMINI_MODEL}`, this.key);
  }

  async removeKey(): Promise<void> {
    await this.vault.remove(KEY_NAME);
    this.remember(null);
    this.turns.set([]);
  }

  async ask(question: string): Promise<void> {
    const q = question.trim();
    const context = this.context();
    if (!q || !context || this.busy()) return;
    await this.load();
    if (!this.key) throw new GeminiError('badKey');
    const history = this.turns();
    this.turns.set([...history, { role: 'user', text: q }]);
    this.busy.set(true);
    try {
      const body = generateRequest(this.i18n.lang(), context, history, q);
      const res = await this.call(
        'POST',
        `${GEMINI_BASE}/models/${GEMINI_MODEL}:generateContent`,
        this.key,
        body,
      );
      this.turns.update((t) => [...t, { role: 'model', text: readAnswer(res) }]);
    } catch (err) {
      // take the question back so it can be sent again
      this.turns.set(history);
      throw err;
    } finally {
      this.busy.set(false);
    }
  }

  clear(): void {
    this.turns.set([]);
  }

  private remember(key: string | null): void {
    this.key = key;
    this.hasKey.set(!!key);
    this.keyHint.set(key ? key.slice(-4) : '');
  }

  /** The key goes in a header, never in the URL, so it does not end up in logs. */
  private async call(
    method: 'GET' | 'POST',
    url: string,
    key: string,
    body?: unknown,
  ): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers: { 'x-goog-api-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new GeminiError('offline');
    }
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (!res.ok) throw new GeminiError(errorKind(res.status, json), `HTTP ${res.status}`);
    return json;
  }
}
