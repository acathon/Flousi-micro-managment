import { ChangeDetectionStrategy, Component, HostListener, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { I18n } from '../core/i18n.service';
import { Key } from '../core/i18n/fr';
import { UiService } from '../core/ui.service';
import { Icon, IconName } from './icon';

interface Item {
  label: Key;
  icon: IconName;
  url: string;
  query?: Record<string, string>;
  strong?: boolean;
}

const ITEMS: Item[] = [
  { label: 'action.scan', icon: 'scan', url: '/add', query: { scan: '1' }, strong: true },
  { label: 'nav.add', icon: 'plus', url: '/add', strong: true },
  { label: 'nav.expenses', icon: 'expenses', url: '/expenses' },
  { label: 'coach.title', icon: 'spark', url: '/coach' },
  { label: 'ai.title', icon: 'bulb', url: '/assistant' },
  { label: 'set.newSalary', icon: 'coins', url: '/salary' },
  { label: 'nav.goals', icon: 'target', url: '/goals' },
  { label: 'nav.deals', icon: 'deals', url: '/deals' },
  { label: 'menu.car', icon: 'car', url: '/tools/car' },
  { label: 'menu.jam', icon: 'users', url: '/tools/jam3iya' },
  { label: 'nav.settings', icon: 'settings', url: '/settings' },
];

/** The menu that rises from the bottom when the centre button of the bar is pressed. Drag it down to close. */
@Component({
  selector: 'app-bottom-menu',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ui.menuOpen()) {
      <div class="menu-backdrop" (click)="close()" aria-hidden="true"></div>
      <div class="menu-sheet" role="dialog" aria-modal="true" [attr.aria-label]="i.t('menu.title')" [style.transform]="drag() ? 'translateY(' + drag() + 'px)' : null">
        <div class="menu-grip" (pointerdown)="grab($event)" (pointermove)="move($event)" (pointerup)="drop()" (pointercancel)="drop()">
          <span></span>
        </div>
        <div class="menu-head">
          <h2>{{ i.t('menu.title') }}</h2>
          <button class="kit-bell" (click)="close()" [attr.aria-label]="i.t('menu.close')"><app-icon name="close" [size]="16" /></button>
        </div>
        <div class="menu-grid">
          @for (it of items; track it.label; let n = $index) {
            <button class="menu-item" [class.strong]="it.strong" [style.animation-delay.ms]="40 * n" (click)="go(it)">
              <span class="menu-tile"><app-icon [name]="it.icon" [size]="26" [weight]="1.8" /></span>
              <span>{{ i.t(it.label) }}</span>
            </button>
          }
        </div>
      </div>
    }
  `,
})
export class BottomMenu {
  protected readonly ui = inject(UiService);
  protected readonly i = inject(I18n);
  private readonly router = inject(Router);
  protected readonly items = ITEMS;
  protected readonly drag = signal(0);
  private y0: number | null = null;

  @HostListener('document:keydown.escape')
  protected close(): void {
    this.ui.menuOpen.set(false);
    this.drag.set(0);
  }

  protected go(it: Item): void {
    this.close();
    this.router.navigate([it.url], { queryParams: it.query });
  }

  protected grab(e: PointerEvent): void {
    this.y0 = e.clientY;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  protected move(e: PointerEvent): void {
    if (this.y0 !== null) this.drag.set(Math.max(0, e.clientY - this.y0));
  }

  protected drop(): void {
    if (this.y0 === null) return;
    this.y0 = null;
    if (this.drag() > 90) this.close();
    else this.drag.set(0);
  }
}
