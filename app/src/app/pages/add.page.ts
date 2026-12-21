import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { isValidDayKey } from '../core/dates';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { parseAmount } from '../core/money';
import { CategoryId, CATEGORIES } from '../core/models';
import { ScannerService } from '../core/scanner.service';
import { successFeedback, warningFeedback } from '../core/haptics';
import { UiService } from '../core/ui.service';
import { CATEGORY_ICONS, Icon } from '../shared/icon';

type ScanState = 'idle' | 'scanning' | 'done' | 'failed' | 'cancelled' | 'webOnly' | 'rejected' | 'withdrawal';

@Component({
  selector: 'app-add',
  imports: [IonContent, Icon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <form class="page" (submit)="$event.preventDefault(); save()" novalidate>
        <div class="band kit-band">
        <div class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/today" [attr.aria-label]="i.t('add.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <h1 style="font-size: 18px">{{ scan() === 'done' || scan() === 'failed' || scan() === 'rejected' || scan() === 'withdrawal' ? i.t('add.scanned') : i.t('add.title') }}</h1>
        </div>
        </div>
        <div class="sheet kit-sheet">

        @if (scan() === 'scanning' || photo()) {
          <div class="receipt-photo" [attr.aria-label]="i.t('add.scanning')">
            @if (photo()) {
              <img [src]="photo()" alt="" />
            } @else {
              <div class="scan-line" aria-hidden="true"></div>
            }
          </div>
        }
        @if (scanMessage()) {
          <p class="small" [class.error]="scanWarns()" [class.muted]="!scanWarns()" role="status" style="margin: 0">{{ scanMessage() }}</p>
        }

        <section class="card" style="gap: 0; padding-top: 6px">
          <label class="card-row" style="align-items: center; min-height: 64px; border-bottom: 1px solid var(--line); font-size: 15px; color: var(--soft)">
            {{ i.t('add.amount') }}
            <span style="display: inline-flex; align-items: baseline; gap: 6px">
              <input class="num" inputmode="decimal" autocomplete="off" placeholder="0,000" [value]="amountText()" (input)="amountText.set(value($event))"
                style="width: 150px; border: 0; outline: none; text-align: end; font: 700 34px var(--font-num); color: var(--ink); background: transparent; letter-spacing: -0.5px" />
              <span class="strong">{{ i.currency }}</span>
            </span>
          </label>
          <label class="card-row" style="align-items: center; min-height: 52px; border-bottom: 1px solid var(--line); font-size: 15px; color: var(--soft)">
            {{ i.t('add.storeLabel') }}
            <input [placeholder]="i.t('add.store')" [value]="storeName()" (input)="storeName.set(value($event))"
              style="flex: 1; min-width: 0; border: 0; outline: none; text-align: end; font: 600 15px var(--ion-font-family); color: var(--ink); background: transparent" />
          </label>
          <div style="display: flex; flex-direction: column; gap: 8px; padding-top: 12px">
            <span style="font-size: 15px; color: var(--soft)">{{ i.t('add.category') }}</span>
            <div class="chips" role="radiogroup" [attr.aria-label]="i.t('add.category')">
              @for (c of categories; track c) {
                <button type="button" class="chip brand" role="radio" [attr.aria-checked]="category() === c" (click)="category.set(c)">
                  <app-icon [name]="icons[c]" [size]="16" />{{ i.t(catKey(c)) }}
                </button>
              }
            </div>
          </div>
          <label style="display: flex; flex-direction: column; gap: 6px; padding-top: 14px; font-size: 15px; color: var(--soft)">
            <span class="field-box" style="min-height: 48px">
              <input [placeholder]="i.t('add.note')" [value]="note()" (input)="note.set(value($event))" />
            </span>
          </label>
        </section>

        @if (scan() !== 'idle' && scan() !== 'webOnly') {
          <p class="small muted" style="display: flex; align-items: center; gap: 6px; margin: 0"><app-icon name="lock" [size]="15" />{{ i.t('add.private') }}</p>
        }
        @if (invalid()) {
          <p class="error" role="alert">{{ i.t('add.invalid') }}</p>
        }

        <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 4px">
          <button type="submit" class="btn btn-primary" style="flex: none" [disabled]="scan() === 'scanning'">
            {{ amount() ? i.t('add.save', { n: i.money(amount()!) }) : i.t('add.saveEmpty') }}
          </button>
          @if (scanner.available) {
            <button type="button" class="btn btn-ghost" style="flex: none" (click)="startScan()" [disabled]="scan() === 'scanning'">
              <app-icon name="scan" />{{ photo() ? i.t('add.retake') : i.t('action.scan') }}
            </button>
          }
        </div>
        </div>
      </form>
    </ion-content>
  `,
})
export class AddPage implements OnInit {
  protected readonly i = inject(I18n);
  protected readonly scanner = inject(ScannerService);
  private readonly store = inject(FlousiStore);
  private readonly router = inject(Router);
  private readonly ui = inject(UiService);
  private readonly route = inject(ActivatedRoute);

  protected readonly categories = CATEGORIES;
  protected readonly icons = CATEGORY_ICONS;
  protected readonly amountText = signal('');
  protected readonly storeName = signal('');
  protected readonly note = signal('');
  protected readonly category = signal<CategoryId>('groceries');
  protected readonly scan = signal<ScanState>('idle');
  protected readonly photo = signal<string | undefined>(undefined);
  protected readonly invalid = signal(false);
  private scannedDay?: string;
  private scannedTime?: string;
  /** an expense with the same amount is already saved that day (till receipt + card slip of one purchase) */
  protected readonly duplicate = signal<number | undefined>(undefined);

  protected readonly amount = computed(() => parseAmount(this.amountText()));
  protected readonly scanMessage = computed(() => {
    switch (this.scan()) {
      case 'scanning': return this.i.t('add.scanning');
      case 'failed': return this.i.t('add.scanFailed');
      case 'cancelled': return this.i.t('add.scanCancelled');
      case 'webOnly': return this.i.t('add.webOnly');
      case 'rejected': return this.i.t('add.scanRejected');
      case 'withdrawal': return this.i.t('add.scanWithdrawal');
      case 'done': {
        const twin = this.duplicate();
        return twin === undefined ? '' : this.i.t('add.scanDuplicate', { amount: this.i.money(twin) });
      }
      default: return '';
    }
  });
  protected readonly scanWarns = computed(() => {
    const s = this.scan();
    return s === 'failed' || s === 'rejected' || (s === 'done' && this.duplicate() !== undefined);
  });

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('scan')) this.startScan();
  }

  protected catKey(c: CategoryId): Key {
    return `cat.${c}` as Key;
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async startScan(): Promise<void> {
    if (!this.scanner.available) {
      this.scan.set('webOnly');
      return;
    }
    this.scan.set('scanning');
    this.duplicate.set(undefined);
    try {
      const { draft, photo } = await this.scanner.scan();
      this.photo.set(photo);
      // a declined card payment or a cash withdrawal is not a spend: fill nothing
      if (draft.kind === 'rejected' || draft.kind === 'withdrawal') {
        this.amountText.set('');
        this.scan.set(draft.kind);
        return;
      }
      if (draft.store) this.storeName.set(draft.store);
      if (draft.store) this.category.set('groceries');
      // keep the receipt's date only if it is in this salary month (an old receipt would distort today)
      const plan = this.store.plan();
      if (draft.day && isValidDayKey(draft.day) && plan && draft.day >= plan.cycleStart && draft.day <= this.store.today()) {
        this.scannedDay = draft.day;
        this.scannedTime = draft.time;
      }
      if (draft.total) {
        const total = draft.total;
        const day = this.scannedDay ?? this.store.today();
        const twin = this.store.data().expenses.find((e) => e.day === day && Math.abs(e.amount - total) < 0.0005);
        this.duplicate.set(twin?.amount);
        this.amountText.set(this.i.money(total));
        this.scan.set('done');
      } else {
        this.scan.set('failed');
      }
    } catch (err) {
      const message = String((err as Error)?.message ?? err).toLowerCase();
      this.scan.set(message.includes('cancel') ? 'cancelled' : 'failed');
    }
  }

  protected async save(): Promise<void> {
    const amount = this.amount();
    if (!amount) {
      this.invalid.set(true);
      return;
    }
    await this.store.addExpense({
      amount,
      category: this.category(),
      store: this.storeName(),
      note: this.note(),
      day: this.scannedDay,
      time: this.scannedDay ? this.scannedTime : undefined,
      source: this.photo() ? 'receipt' : 'manual',
    });
    const left = this.store.snapshot()?.leftToday ?? 0;
    if (left < 0) warningFeedback();
    else successFeedback();
    this.ui.notify({
      text: this.i.t('island.added', { amount: this.i.money(amount) }),
      sub: left < 0 ? this.i.t('island.over', { over: this.i.money(-left) }) : this.i.t('island.left', { left: this.i.money(left) }),
      icon: left < 0 ? 'flame' : 'check',
      tone: left < 0 ? 'over' : 'ok',
    });
    await this.router.navigateByUrl('/today', { replaceUrl: true });
  }
}
