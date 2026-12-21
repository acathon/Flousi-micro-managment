import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DealsService } from '../core/deals.service';
import { I18n } from '../core/i18n.service';
import { UiService } from '../core/ui.service';
import { Icon } from './icon';

export type Tab = 'today' | 'expenses' | 'deals' | 'goals' | 'none';

/** The kit's bottom navigation: icons only, the current one in a mint tile; the centre opens the menu. */
@Component({
  selector: 'app-tab-bar',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tab-bar" [attr.aria-label]="i.t('nav.today')">
      <a routerLink="/today" [class.active]="active() === 'today'" [attr.aria-current]="active() === 'today' ? 'page' : null" [attr.aria-label]="i.t('nav.today')">
        <app-icon name="home" [size]="26" [weight]="1.8" />
      </a>
      <a routerLink="/expenses" [class.active]="active() === 'expenses'" [attr.aria-current]="active() === 'expenses' ? 'page' : null" [attr.aria-label]="i.t('nav.expenses')">
        <app-icon name="expenses" [size]="26" [weight]="1.8" />
      </a>
      <button class="tab-menu" [class.open]="ui.menuOpen()" (click)="ui.menuOpen.set(!ui.menuOpen())" [attr.aria-expanded]="ui.menuOpen()" [attr.aria-label]="ui.menuOpen() ? i.t('menu.close') : i.t('menu.open')">
        <app-icon name="plus" [size]="26" [weight]="2.2" />
      </button>
      <a routerLink="/deals" class="tab-deals" [class.active]="active() === 'deals'" [attr.aria-current]="active() === 'deals' ? 'page' : null" [attr.aria-label]="i.t('nav.deals')">
        <app-icon name="deals" [size]="26" [weight]="1.8" />
        @if (urgentDeals()) {
          <span class="tab-dot" [attr.aria-label]="i.t('deals.lastDay')"></span>
        }
      </a>
      <a routerLink="/goals" [class.active]="active() === 'goals'" [attr.aria-current]="active() === 'goals' ? 'page' : null" [attr.aria-label]="i.t('nav.goals')">
        <app-icon name="target" [size]="26" [weight]="1.8" />
      </a>
    </nav>
  `,
})
export class TabBar {
  protected readonly i = inject(I18n);
  protected readonly ui = inject(UiService);
  private readonly deals = inject(DealsService);
  readonly active = input.required<Tab>();
  protected readonly urgentDeals = computed(() => (this.deals.data()?.catalogues ?? []).some((c) => c.days_left <= 1));
}
