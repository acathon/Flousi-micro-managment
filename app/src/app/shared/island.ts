import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18n } from '../core/i18n.service';
import { UiService } from '../core/ui.service';
import { Icon } from './icon';

/**
 * A pill at the top of the screen that grows to show a short note (expense added, what is left
 * today, deals refreshed). Tap it to open the detail, swipe it up to send it away.
 */
@Component({
  selector: 'app-island',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="island-slot" aria-live="polite" aria-atomic="true">
      @if (ui.island(); as n) {
        <button
          class="island"
          [class]="'island tone-' + n.tone + (ui.islandOpen() ? ' open' : '')"
          [attr.aria-expanded]="ui.islandOpen()"
          (click)="ui.toggleIsland()"
          (pointerdown)="start($event)"
          (pointerup)="end($event)"
        >
          <span class="island-dot"><app-icon [name]="n.icon" [size]="16" [weight]="2.4" /></span>
          <span class="island-text">
            <b>{{ n.text }}</b>
            @if (ui.islandOpen() && n.sub) { <small>{{ n.sub }}</small> }
          </span>
        </button>
      }
    </div>
  `,
})
export class Island {
  protected readonly ui = inject(UiService);
  protected readonly i = inject(I18n);
  private y0: number | null = null;

  protected start(e: PointerEvent): void {
    this.y0 = e.clientY;
  }

  protected end(e: PointerEvent): void {
    if (this.y0 !== null && this.y0 - e.clientY > 24) this.ui.hideIsland();
    this.y0 = null;
  }
}
