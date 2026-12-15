import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'today' | 'expenses' | 'plus' | 'deals' | 'settings' | 'scan' | 'receipt' | 'coffee' | 'bag' | 'bus'
  | 'heart' | 'dots' | 'check' | 'lock' | 'back' | 'chevron' | 'bulb' | 'trash' | 'close' | 'calendar';

/** Line icons drawn for Flousi (24 × 24, stroke = currentColor). */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display:inline-flex;flex:none' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      [attr.stroke-width]="weight()" stroke-linecap="round" stroke-linejoin="round" class="icon-flip-rtl"
      [class.no-flip]="!flip()">
      @switch (name()) {
        @case ('today') { <circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 2" /> }
        @case ('expenses') { <path d="M5 19V11M12 19V5M19 19v-5" /> }
        @case ('plus') { <path d="M12 5v14M5 12h14" /> }
        @case ('deals') { <path d="M20 12l-8 8-8-8V4h8z" /><circle cx="8.5" cy="8.5" r="1.3" /> }
        @case ('settings') { <path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /> }
        @case ('scan') { <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 9h8M8 12h8M8 15h5" /> }
        @case ('receipt') { <path d="M5 4h14v16l-2.5-1.5L14 20l-2-1.5L10 20l-2.5-1.5L5 20z" /><path d="M9 9h6M9 13h4" /> }
        @case ('coffee') { <path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" /><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3" /> }
        @case ('bag') { <path d="M5 8h14l-1 12H6z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /> }
        @case ('bus') { <rect x="5" y="4" width="14" height="13" rx="3" /><path d="M5 11h14M8 20v-3M16 20v-3M8.5 14h.01M15.5 14h.01" /> }
        @case ('heart') { <path d="M12 19s-7-4.2-7-9.2C5 7.6 6.7 6 8.8 6c1.4 0 2.6.8 3.2 2 .6-1.2 1.8-2 3.2-2C17.3 6 19 7.6 19 9.8c0 5-7 9.2-7 9.2z" /> }
        @case ('dots') { <path d="M6 12h.01M12 12h.01M18 12h.01" /> }
        @case ('check') { <path d="M5 12.5l4.5 4.5L19 7.5" /> }
        @case ('lock') { <rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /> }
        @case ('back') { <path d="M15 5l-7 7 7 7" /> }
        @case ('chevron') { <path d="M9 6l6 6-6 6" /> }
        @case ('bulb') { <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z" /> }
        @case ('trash') { <path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /> }
        @case ('close') { <path d="M6 6l12 12M18 6L6 18" /> }
        @case ('calendar') { <rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /> }
      }
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly weight = input(2);
  /** arrows mirror in Arabic; set false for icons that must not */
  readonly flip = input(false);
}

export const CATEGORY_ICONS: Record<string, IconName> = {
  groceries: 'receipt',
  cafe: 'coffee',
  shopping: 'bag',
  transport: 'bus',
  health: 'heart',
  other: 'dots',
};
