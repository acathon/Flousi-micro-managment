import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DealsService } from '../core/deals.service';
import { I18n } from '../core/i18n.service';
import { Icon } from './icon';

export type Tab = 'today' | 'expenses' | 'deals' | 'settings';

@Component({
  selector: 'app-tab-bar',
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="tab-bar" [attr.aria-label]="i.t('nav.today')">
      <a routerLink="/today" [class.active]="active() === 'today'" [attr.aria-current]="active() === 'today' ? 'page' : null">
        <app-icon name="today" [size]="22" />{{ i.t('nav.today') }}
      </a>
      <a routerLink="/expenses" [class.active]="active() === 'expenses'" [attr.aria-current]="active() === 'expenses' ? 'page' : null">
        <app-icon name="expenses" [size]="22" />{{ i.t('nav.expenses') }}
      </a>
      <a routerLink="/add" class="tab-add" [attr.aria-label]="i.t('nav.add')">
        <app-icon name="plus" [size]="24" [weight]="2.4" />
      </a>
      <a routerLink="/deals" class="tab-deals" [class.active]="active() === 'deals'" [attr.aria-current]="active() === 'deals' ? 'page' : null">
        <app-icon name="deals" [size]="22" />{{ i.t('nav.deals') }}
        @if (urgentDeals()) {
          <span class="tab-dot" [attr.aria-label]="i.t('deals.lastDay')"></span>
        }
      </a>
      <a routerLink="/settings" [class.active]="active() === 'settings'" [attr.aria-current]="active() === 'settings' ? 'page' : null">
        <app-icon name="settings" [size]="22" />{{ i.t('nav.settings') }}
      </a>
    </nav>
  `,
})
export class TabBar {
  protected readonly i = inject(I18n);
  private readonly deals = inject(DealsService);
  readonly active = input.required<Tab>();
  protected readonly urgentDeals = computed(() => (this.deals.data()?.catalogues ?? []).some((c) => c.days_left <= 1));
}
