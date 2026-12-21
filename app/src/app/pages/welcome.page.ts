import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { IonContent } from '@ionic/angular';
import { FlousiStore } from '../core/flousi.store';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { Icon, IconName } from '../shared/icon';

interface Slide {
  title: Key;
  text: Key;
  icon: IconName;
}

const SLIDES: Slide[] = [
  { title: 'welcome.s1.title', text: 'welcome.s1.text', icon: 'coins' },
  { title: 'welcome.s2.title', text: 'welcome.s2.text', icon: 'scan' },
  { title: 'welcome.s3.title', text: 'welcome.s3.text', icon: 'deals' },
];

/**
 * First launch, after the kit's launch and onboarding screens: the mint splash with the logo,
 * then three slides on a rounded sheet (swipe or tap Next), then the salary setup.
 */
@Component({
  selector: 'app-welcome',
  imports: [IonContent, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-content [fullscreen]="true">
      @if (step() === 0) {
        <div class="launch">
          <div class="launch-logo" aria-hidden="true"><span>f</span></div>
          <h1>Flousi</h1>
          <p>{{ i.t('welcome.tagline') }}</p>
          <button class="btn launch-go" (click)="step.set(1)">{{ i.t('welcome.start') }}</button>
          <div class="launch-langs" role="group" [attr.aria-label]="i.t('lang.button')">
            <button [attr.aria-pressed]="i.lang() === 'fr'" (click)="store.setLang('fr')">Français</button>
            <button [attr.aria-pressed]="i.lang() === 'ar'" (click)="store.setLang('ar')" lang="ar">العربية</button>
            <button [attr.aria-pressed]="i.lang() === 'en'" (click)="store.setLang('en')">English</button>
          </div>
        </div>
      } @else {
        <div class="onboard" (pointerdown)="grab($event)" (pointerup)="drop($event)">
          @for (s of [slide()]; track step()) {
            <h1 class="onboard-title">{{ i.t(s.title) }}</h1>
            <div class="onboard-sheet">
              <div class="onboard-art"><app-icon [name]="s.icon" [size]="120" [weight]="1.2" /></div>
              <p class="onboard-text">{{ i.t(s.text) }}</p>
              <button class="onboard-next" (click)="next()">{{ isLast() ? i.t('welcome.start') : i.t('welcome.next') }}</button>
              <div class="onboard-dots" aria-hidden="true">
                @for (d of slides; track $index) { <i [class.on]="$index === step() - 1"></i> }
              </div>
              <button class="btn btn-ghost onboard-skip" (click)="done()">{{ i.t('welcome.skip') }}</button>
            </div>
          }
        </div>
      }
    </ion-content>
  `,
})
export class WelcomePage {
  protected readonly i = inject(I18n);
  protected readonly store = inject(FlousiStore);
  private readonly router = inject(Router);
  protected readonly slides = SLIDES;
  /** 0: launch screen, 1..3: slides */
  protected readonly step = signal(0);
  protected readonly slide = computed(() => SLIDES[Math.max(0, this.step() - 1)]);
  protected readonly isLast = computed(() => this.step() >= SLIDES.length);
  private x0: number | null = null;

  protected next(): void {
    if (this.isLast()) this.done();
    else this.step.update((n) => n + 1);
  }

  protected back(): void {
    this.step.update((n) => Math.max(0, n - 1));
  }

  protected done(): void {
    this.router.navigateByUrl('/setup', { replaceUrl: true });
  }

  protected grab(e: PointerEvent): void {
    this.x0 = e.clientX;
  }

  /** A swipe moves between slides, in the reading direction of the language. */
  protected drop(e: PointerEvent): void {
    if (this.x0 === null) return;
    const dx = (e.clientX - this.x0) * (document.documentElement.dir === 'rtl' ? -1 : 1);
    this.x0 = null;
    if (dx < -50) this.next();
    else if (dx > 50) this.back();
  }
}
