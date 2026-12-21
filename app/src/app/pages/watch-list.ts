import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Browser } from '@capacitor/browser';
import { AlertPermission, DealAlerts } from '../core/deal-alerts';
import { DealsService } from '../core/deals.service';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import {
  isListed,
  isSearchable,
  isValidTime,
  matchList,
  MAX_ITEMS,
  MAX_WORDS_LENGTH,
} from '../core/watchlist';
import { Icon } from '../shared/icon';

/**
 * "Ma liste" tab of the deals page: the products to watch, each with its best deal today,
 * and the daily notification (time, on/off, a test).
 * Uses the shared classes of styles.scss (card, field-box, rows, switch, btn) so a restyle of
 * those classes restyles this screen too.
 */
@Component({
  selector: 'app-watch-list',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="card" [attr.aria-label]="i.t('list.add')" (submit)="add($event)">
      <h2>{{ i.t('list.title') }}</h2>
      <span class="small muted">{{ i.t('list.intro') }}</span>
      <div class="field-row" style="align-items: center">
        <span class="field-box" style="min-height: 50px">
          <input
            [value]="text()"
            (input)="typed($event)"
            [placeholder]="i.t('list.placeholder')"
            [attr.maxlength]="maxLength"
            [attr.aria-label]="i.t('list.add')"
            enterkeyhint="done"
            autocapitalize="off"
          />
        </span>
        <button
          class="btn btn-primary"
          style="flex: none; padding: 0 18px"
          type="submit"
          [disabled]="!text().trim() || full()"
        >
          {{ i.t('action.add') }}
        </button>
      </div>
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </form>

    @if (rows().length) {
      <div class="rows" role="list" [attr.aria-label]="i.t('list.title')">
        @for (r of rows(); track r.item.id) {
          <div class="row" role="listitem">
            @if (r.deal; as d) {
              <button
                class="row-text"
                style="border: 0; background: transparent; padding: 8px 0; text-align: start; cursor: pointer; color: inherit; font: inherit"
                (click)="open(d.url)"
                [attr.aria-label]="i.t('list.openDeal', { name: d.name })"
              >
                <b>{{ r.item.words }}</b>
                <small class="clamp-2">{{ d.name }}{{ r.store ? ' · ' + r.store : '' }}</small>
              </button>
              <span class="price">
                <span class="num strong">{{ i.money(d.price) }}</span>
                @if (d.discount_pct) {
                  <span class="badge urgent num">−{{ d.discount_pct }}%</span>
                }
              </span>
            } @else {
              <span class="row-text" style="padding: 8px 0">
                <b>{{ r.item.words }}</b>
                <small>{{ deals.data() ? i.t('list.none') : i.t('deals.loading') }}</small>
              </span>
            }
            <button
              class="row-delete"
              (click)="store.removeWatch(r.item.id)"
              [attr.aria-label]="i.t('list.remove', { name: r.item.words })"
            >
              <app-icon name="trash" [size]="18" />
            </button>
          </div>
        }
      </div>
      <span class="small muted" style="margin: 0 4px">{{ i.t('list.source') }}</span>
    } @else {
      <p class="empty">{{ i.t('list.empty') }}</p>
    }

    @if (alerts.supported) {
      <section class="card" [attr.aria-label]="i.t('alerts.title')">
        <div class="row" style="min-height: 40px">
          <span class="row-text"
            ><b>{{ i.t('alerts.title') }}</b
            ><small>{{ i.t('alerts.sub') }}</small></span
          >
          <button
            class="switch"
            role="switch"
            [attr.aria-checked]="settings().on"
            [attr.aria-label]="i.t('alerts.title')"
            (click)="toggle()"
          >
            <i></i>
          </button>
        </div>
        @if (settings().on) {
          <label class="field">
            {{ i.t('alerts.time') }}
            <span class="field-box" style="min-height: 50px"
              ><input type="time" class="num" [value]="settings().time" (change)="setTime($event)"
            /></span>
            <span class="small muted" style="font-weight: 400">{{ i.t('alerts.timeNote') }}</span>
          </label>
          <button
            class="btn btn-outline"
            style="flex: none"
            (click)="test()"
            [disabled]="testing()"
          >
            {{ testing() ? i.t('alerts.testSent') : i.t('alerts.test') }}
          </button>
        }
        @if (permission() === 'denied') {
          <p class="error" role="alert">{{ i.t('alerts.denied') }}</p>
        }
      </section>
    }
  `,
})
export class WatchList implements OnInit {
  protected readonly store = inject(FlousiStore);
  protected readonly deals = inject(DealsService);
  protected readonly alerts = inject(DealAlerts);
  protected readonly i = inject(I18n);
  protected readonly maxLength = MAX_WORDS_LENGTH;

  protected readonly text = signal('');
  protected readonly error = signal('');
  protected readonly testing = signal(false);
  protected readonly permission = signal<AlertPermission | null>(null);

  protected readonly settings = computed(() => this.store.data().alerts);
  protected readonly full = computed(() => this.store.data().watchlist.length >= MAX_ITEMS);
  protected readonly rows = computed(() =>
    matchList(this.store.data().watchlist, this.deals.data()?.products ?? []),
  );

  async ngOnInit(): Promise<void> {
    if (!this.alerts.supported) return;
    const state = await this.alerts.permission();
    this.permission.set(state);
    // turned off in Android's settings since: show it as off
    if (state === 'denied' && this.settings().on)
      await this.store.setAlerts({ ...this.settings(), on: false });
  }

  protected typed(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
    this.error.set('');
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const words = this.text();
    const list = this.store.data().watchlist;
    if (!isSearchable(words)) return this.error.set(this.i.t('list.tooShort'));
    if (isListed(words, list)) return this.error.set(this.i.t('list.already'));
    if (list.length >= MAX_ITEMS) return this.error.set(this.i.t('list.full', { n: MAX_ITEMS }));
    if (await this.store.addWatch(words)) this.text.set('');
  }

  protected async toggle(): Promise<void> {
    const on = !this.settings().on;
    if (on) {
      const state = await this.alerts.askPermission();
      this.permission.set(state);
      if (state !== 'granted') return;
    }
    await this.store.setAlerts({ ...this.settings(), on });
  }

  protected async setTime(event: Event): Promise<void> {
    const time = (event.target as HTMLInputElement).value;
    if (isValidTime(time)) await this.store.setAlerts({ ...this.settings(), time });
  }

  protected async test(): Promise<void> {
    this.testing.set(true);
    await this.alerts.test().catch((err) => console.warn('test notification failed', err));
    setTimeout(() => this.testing.set(false), 4000);
  }

  protected async open(url: string): Promise<void> {
    await Browser.open({ url });
  }
}
