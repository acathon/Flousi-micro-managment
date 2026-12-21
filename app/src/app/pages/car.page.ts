import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { IonContent, IonFooter } from '@ionic/angular';
import { carCost, Check, monthsToSave } from '../core/car';
import { Companion } from '../core/companion';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { parseAmount } from '../core/money';
import { CAR_LOAN, Fuel, FUEL_PRICE, RATES, VOITURE_POPULAIRE } from '../core/tunisia-rules';
import { Icon } from '../shared/icon';
import { TabBar } from '../shared/tab-bar';

type Kind = 'used' | 'new' | 'populaire';
const CVS = [4, 5, 6, 7, 8, 9, 10, 12];

/** The real cost of a car, credit included, checked against Tunisian rules. */
@Component({
  selector: 'app-car',
  imports: [IonContent, IonFooter, RouterLink, Icon, TabBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content>
      <div class="page">
        <div class="band kit-band">
        <header class="page-head kit-title">
          <a class="round-btn icon-only" routerLink="/goals" [attr.aria-label]="i.t('coach.back')"><app-icon name="back" [flip]="true" [weight]="2.2" /></a>
          <div class="greet"><h1>{{ i.t('car.title') }}</h1><small>{{ i.t('car.sub') }}</small></div>
        </header>
        </div>
        <div class="sheet kit-sheet">

        <div class="segment" role="radiogroup" [attr.aria-label]="i.t('car.kind')">
          @for (k of kinds; track k) {
            <button role="radio" [attr.aria-checked]="kind() === k" (click)="setKind(k)">{{ i.t(kindKey(k)) }}</button>
          }
        </div>

        <div class="field-row">
          <label class="field">
            {{ i.t('car.price') }}
            <span class="field-box"><input class="big num" inputmode="decimal" [value]="price()" (input)="price.set(v($event))" placeholder="35000" /><span class="unit">{{ i.currency }}</span></span>
          </label>
        </div>

        <div style="display: flex; flex-direction: column; gap: 8px">
          <span class="small strong" style="color: var(--ink-2)">{{ i.t('car.cv') }}</span>
          <div class="chips" role="radiogroup" [attr.aria-label]="i.t('car.cv')">
            @for (n of cvs; track n) {
              <button class="chip brand num" role="radio" [attr.aria-checked]="cv() === n" [disabled]="kind() === 'populaire' && n > 4" (click)="cv.set(n)">{{ n === 12 ? '12+' : n }} CV</button>
            }
          </div>
          <div class="segment" role="radiogroup" [attr.aria-label]="i.t('car.fuel')">
            <button role="radio" [attr.aria-checked]="fuel() === 'essence'" (click)="fuel.set('essence')">{{ i.t('car.essence') }}</button>
            <button role="radio" [attr.aria-checked]="fuel() === 'diesel'" (click)="fuel.set('diesel')">{{ i.t('car.diesel') }}</button>
          </div>
        </div>

        <section class="card" [attr.aria-label]="i.t('car.useTitle')">
          <h2>{{ i.t('car.useTitle') }}</h2>
          <div class="field-row">
            <label class="field">{{ i.t('car.km') }}<span class="field-box small-box"><input class="num" inputmode="numeric" [value]="km()" (input)="km.set(v($event))" /><span class="unit">km</span></span></label>
            <label class="field">{{ i.t('car.litres') }}<span class="field-box small-box"><input class="num" inputmode="decimal" [value]="litres()" (input)="litres.set(v($event))" /><span class="unit">L</span></span></label>
          </div>
          <div class="field-row">
            <label class="field">{{ i.t('car.insurance') }}<span class="field-box small-box"><input class="num" inputmode="decimal" [value]="insurance()" (input)="insurance.set(v($event))" placeholder="0" /><span class="unit">{{ i.currency }}</span></span></label>
            <label class="field">{{ i.t('car.other') }}<span class="field-box small-box"><input class="num" inputmode="decimal" [value]="other()" (input)="other.set(v($event))" placeholder="0" /><span class="unit">{{ i.currency }}</span></span></label>
          </div>
          <span class="small muted">{{ i.t('car.useNote') }}</span>
          <div class="segment" role="radiogroup" [attr.aria-label]="i.t('car.years')">
            @for (y of yearsList; track y) {
              <button role="radio" [attr.aria-checked]="years() === y" (click)="years.set(y)">{{ i.t('car.yearsN', { n: y }) }}</button>
            }
          </div>
        </section>

        <section class="card" [attr.aria-label]="i.t('car.creditTitle')">
          <div class="row" style="min-height: 40px">
            <span class="row-text"><b>{{ i.t('car.creditTitle') }}</b><small>{{ i.t('car.creditSub', { pct: shareRule() }) }}</small></span>
            <button class="switch" role="switch" [attr.aria-checked]="credit()" [attr.aria-label]="i.t('car.creditTitle')" (click)="credit.set(!credit())"><i></i></button>
          </div>
          @if (credit()) {
            <div class="field-row">
              <label class="field">{{ i.t('car.down') }}<span class="field-box small-box"><input class="num" inputmode="decimal" [value]="downText()" (input)="down.set(v($event))" /><span class="unit">{{ i.currency }}</span></span></label>
              <label class="field">{{ i.t('car.rate') }}<span class="field-box small-box"><input class="num" inputmode="decimal" [value]="rate()" (input)="rate.set(v($event))" /><span class="unit">%</span></span></label>
            </div>
            <div class="segment" role="radiogroup" [attr.aria-label]="i.t('car.months')">
              @for (m of monthOptions(); track m) {
                <button role="radio" [attr.aria-checked]="months() === m" (click)="months.set(m)">{{ i.t('car.yearsN', { n: m / 12 }) }}</button>
              }
            </div>
          }
          @if (kind() === 'populaire') {
            <div class="row" style="min-height: 40px">
              <span class="row-text"><b>{{ i.t('car.couple') }}</b><small>{{ i.t('car.coupleSub') }}</small></span>
              <button class="switch" role="switch" [attr.aria-checked]="couple()" [attr.aria-label]="i.t('car.couple')" (click)="couple.set(!couple())"><i></i></button>
            </div>
          }
        </section>

        @if (result(); as r) {
          <section class="card hero" [attr.aria-label]="i.t('car.resultTitle')">
            <span class="small hero-muted" style="z-index: 1">{{ i.t('car.perMonthLabel', { n: years() }) }}</span>
            <span style="display: flex; align-items: baseline; gap: 6px; z-index: 1"><span class="big-stat num">{{ i.dinars(r.perMonth) }}</span><span class="strong">{{ i.currency }}</span></span>
            <div class="facts" style="z-index: 1">
              <div class="fact"><span class="hero-muted">{{ i.t('car.total', { n: years() }) }}</span><span class="num strong">{{ i.dinars(r.totalCost) }} {{ i.currency }}</span></div>
              @if (credit()) {
                <div class="fact"><span class="hero-muted">{{ i.t('car.monthly', { n: months() }) }}</span><span class="num strong">{{ i.dinars(r.monthly) }} {{ i.currency }}</span></div>
                <div class="fact"><span class="hero-muted">{{ i.t('car.interest') }}</span><span class="num strong">{{ i.dinars(r.interest) }} {{ i.currency }}</span></div>
              }
              <div class="fact"><span class="hero-muted">{{ i.t('car.fuelYear', { p: i.money(fuelPrice()) }) }}</span><span class="num strong">{{ i.dinars(r.fuelPerYear) }} {{ i.currency }}</span></div>
              <div class="fact"><span class="hero-muted">{{ i.t('car.vignette') }}</span><span class="num strong">{{ i.dinars(r.vignette) }} {{ i.currency }}</span></div>
            </div>
          </section>

          @if (r.checks.length) {
            <section class="card" [attr.aria-label]="i.t('car.rulesTitle')">
              <h2 style="display: flex; gap: 8px; align-items: center"><app-icon name="scale" />{{ i.t('car.rulesTitle') }}</h2>
              @for (ch of r.checks; track ch.kind) {
                <div class="insight">
                  <span [class]="'ico ' + (ch.ok ? 'blue' : 'over')"><app-icon [name]="ch.ok ? 'check' : 'flame'" [weight]="2.2" /></span>
                  <span><b>{{ checkTitle(ch) }}</b><p>{{ checkText(ch) }}</p></span>
                </div>
              }
            </section>
          }

          <section class="card" [attr.aria-label]="i.t('car.saveTitle')">
            <h2>{{ i.t('car.saveTitle') }}</h2>
            @if (c.perMonth() > 0) {
              <p class="small" style="margin: 0; line-height: 19px">{{ saveText() }}</p>
            } @else {
              <p class="small muted" style="margin: 0">{{ i.t('car.noSavings') }}</p>
            }
            <button class="btn btn-primary" style="flex: none" (click)="makeGoal()"><app-icon name="target" />{{ credit() ? i.t('car.goalDown') : i.t('car.goalFull') }}</button>
          </section>

          <section class="small muted sources">
            <b>{{ i.t('car.sources') }}</b>
            <span>{{ i.t('car.srcRates', { a: i.pct(rates.consumerAverage), b: i.pct(rates.consumerThreshold) }) }}</span>
            <span>{{ i.t('car.srcBank') }}</span>
            <span>{{ i.t('car.srcVignette') }}</span>
            <span>{{ i.t('car.srcFuel', { e: i.money(fuelPrices.essence), d: i.money(fuelPrices.diesel) }) }}</span>
            @if (kind() === 'populaire') { <span>{{ i.t('car.srcPop', { a: i.dinars(popRange[0]), b: i.dinars(popRange[1]) }) }}</span> }
            <span>{{ i.t('car.srcNote') }}</span>
          </section>
        } @else {
          <p class="empty">{{ i.t('car.enterPrice') }}</p>
        }
        </div>
      </div>
    </ion-content>
    <ion-footer><app-tab-bar active="goals" /></ion-footer>
  `,
})
export class CarPage {
  protected readonly store = inject(FlousiStore);
  protected readonly i = inject(I18n);
  protected readonly c = inject(Companion);
  private readonly router = inject(Router);

  protected readonly kinds: Kind[] = ['used', 'new', 'populaire'];
  protected readonly cvs = CVS;
  protected readonly yearsList = [3, 5, 7];
  protected readonly rates = RATES;
  protected readonly fuelPrices = FUEL_PRICE;
  protected readonly popRange = VOITURE_POPULAIRE.priceRange;

  protected readonly kind = signal<Kind>('used');
  protected readonly price = signal('');
  protected readonly cv = signal(5);
  protected readonly fuel = signal<Fuel>('essence');
  protected readonly km = signal('15000');
  protected readonly litres = signal('6');
  protected readonly insurance = signal('');
  protected readonly other = signal('');
  protected readonly years = signal(5);
  protected readonly credit = signal(true);
  protected readonly down = signal('');
  protected readonly rate = signal(String(RATES.consumerAverage).replace('.', ','));
  protected readonly months = signal(60);
  protected readonly couple = signal(false);

  protected readonly priceValue = computed(() => parseAmount(this.price()) ?? 0);
  protected readonly minDown = computed(() => Math.ceil(this.priceValue() * (1 - CAR_LOAN.shareFor(this.cv()))));
  protected readonly downValue = computed(() => (this.down() === '' ? this.minDown() : (parseAmount(this.down()) ?? 0)));
  protected readonly downText = computed(() => (this.down() === '' ? (this.minDown() ? String(this.minDown()) : '') : this.down()));
  protected readonly shareRule = computed(() => Math.round(CAR_LOAN.shareFor(this.cv()) * 100));
  protected readonly fuelPrice = computed(() => FUEL_PRICE[this.fuel()]);
  protected readonly monthOptions = computed(() => (this.kind() === 'used' ? [36, 48, 60] : [48, 60, 84]));

  protected readonly result = computed(() => {
    const price = this.priceValue();
    if (!price) return null;
    return carCost({
      price,
      used: this.kind() === 'used',
      populaire: this.kind() === 'populaire',
      cv: this.cv(),
      fuel: this.fuel(),
      litresPer100: Number(this.litres().replace(',', '.')) || 0,
      kmPerYear: Number(this.km().replace(/\s/g, '')) || 0,
      insurancePerYear: parseAmount(this.insurance()) ?? 0,
      otherPerYear: parseAmount(this.other()) ?? 0,
      years: this.years(),
      credit: this.credit(),
      down: this.downValue(),
      ratePct: Number(this.rate().replace(',', '.')) || 0,
      months: this.months(),
      salary: this.store.plan()?.salary ?? 0,
      couple: this.couple(),
      today: this.store.today(),
    });
  });

  protected readonly saveText = computed(() => {
    const r = this.result();
    if (!r) return '';
    const per = this.c.perMonth();
    if (this.credit()) {
      const m = monthsToSave(this.downValue(), per);
      return this.i.t('car.saveDown', { n: this.i.dinars(per), d: this.i.dinars(this.downValue()), m, full: monthsToSave(this.priceValue(), per), i: this.i.dinars(r.interest) });
    }
    return this.i.t('car.saveFull', { n: this.i.dinars(per), m: monthsToSave(this.priceValue(), per) });
  });

  protected v(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  protected kindKey(k: Kind): Key {
    return `car.kind.${k}` as Key;
  }

  protected setKind(k: Kind): void {
    this.kind.set(k);
    if (k === 'populaire') this.cv.set(4);
    if (!this.monthOptions().includes(this.months())) this.months.set(60);
  }

  protected checkTitle(ch: Check): string {
    return this.i.t(`car.check.${ch.kind}.${ch.ok ? 'ok' : 'ko'}` as Key);
  }

  protected checkText(ch: Check): string {
    const i = this.i;
    const params = {
      value: ch.kind === 'rate' ? i.pct(ch.value) : ch.kind === 'months' ? ch.value / 12 : i.dinars(ch.value),
      limit: ch.kind === 'rate' ? i.pct(ch.limit) : ch.kind === 'months' ? ch.limit / 12 : i.dinars(ch.limit),
    };
    return i.t(`car.check.${ch.kind}.text` as Key, params);
  }

  protected makeGoal(): void {
    const price = this.credit() ? this.downValue() : this.priceValue();
    const name = this.credit() ? this.i.t('car.goalNameDown') : this.i.t('car.goalName');
    this.router.navigate(['/goals', 'new'], { queryParams: { name, kind: 'car', price: Math.ceil(price) } });
  }
}
