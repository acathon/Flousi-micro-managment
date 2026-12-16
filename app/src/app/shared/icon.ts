import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'today' | 'expenses' | 'plus' | 'deals' | 'settings' | 'scan' | 'receipt' | 'coffee' | 'bag' | 'bus'
  | 'heart' | 'dots' | 'check' | 'lock' | 'back' | 'chevron' | 'bulb' | 'trash' | 'close' | 'calendar'
  | 'spark' | 'trend' | 'trendDown' | 'flame' | 'target' | 'piggy' | 'car' | 'gamepad' | 'phone' | 'plane'
  | 'home' | 'moon' | 'sheep' | 'pencil' | 'sun' | 'users' | 'coins' | 'scale' | 'eye' | 'up' | 'down';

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
        @case ('spark') { <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /> }
        @case ('trend') { <path d="M4 17l5.5-5.5 3.5 3.5L20 8" /><path d="M15 8h5v5" /> }
        @case ('trendDown') { <path d="M4 7l5.5 5.5 3.5-3.5L20 16" /><path d="M15 16h5v-5" /> }
        @case ('flame') { <path d="M12 21a6 6 0 0 1-6-6c0-3.5 3-5.5 3-9 2.5 1.5 4 3.5 4.5 6 .8-.6 1.3-1.6 1.5-2.6 1.9 1.5 3 3.6 3 5.6a6 6 0 0 1-6 6z" /> }
        @case ('target') { <circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><path d="M12 12h.01" /> }
        @case ('piggy') { <path d="M5 11a6 5 0 0 1 6-5h2a6 5 0 0 1 5.6 3.2L21 9v4l-2 .6A6 5 0 0 1 16 16.4V19h-3v-2h-2v2H8v-2.8A5 5 0 0 1 5 12z" /><path d="M15 10.5h.01" /> }
        @case ('car') { <path d="M5 16V12l2-5h10l2 5v4M5 16h14M5 16v2M19 16v2M4 12h16" /><path d="M8 13.5h.01M16 13.5h.01" /> }
        @case ('gamepad') { <path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.6 2.6a2.5 2.5 0 0 1-4.3 1.1L14.5 15h-5L8 16.6a2.5 2.5 0 0 1-4.3-1.1l-.6-2.6A4 4 0 0 1 7 8z" /><path d="M8 10.5v3M6.5 12h3M15.5 11h.01M17 13h.01" /> }
        @case ('phone') { <rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /> }
        @case ('plane') { <path d="M10.5 13.5L4 11l1.5-1.5 7 1 4-4.5a1.8 1.8 0 0 1 2.5 2.5l-4.5 4 1 7L14 21l-2.5-6.5-3 3V20l-1.5 1-1-3.5L2.5 16l1-1.5H6z" /> }
        @case ('home') { <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z" /> }
        @case ('moon') { <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" /><path d="M17 4l.6 1.4L19 6l-1.4.6L17 8l-.6-1.4L15 6l1.4-.6z" /> }
        @case ('sheep') { <path d="M7 10a3 3 0 0 1 5-2 3 3 0 0 1 5 2 2.5 2.5 0 0 1 0 5 3 3 0 0 1-5 1 3 3 0 0 1-5-1 2.5 2.5 0 0 1 0-5z" /><path d="M9 16v3M15 16v3M17 10h2.5l1 2-1.5 1" /> }
        @case ('pencil') { <path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3" /> }
        @case ('sun') { <circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /> }
        @case ('users') { <circle cx="9" cy="9" r="3" /><circle cx="16.5" cy="10" r="2.5" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 15.3A4.5 4.5 0 0 1 21 19" /> }
        @case ('coins') { <ellipse cx="9" cy="7" rx="5" ry="2.5" /><path d="M4 7v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V7" /><path d="M10 15.5c.6 1.2 2.6 2 5 2 2.8 0 5-1.1 5-2.5v-4c0-1.4-2.2-2.5-5-2.5" /> }
        @case ('scale') { <path d="M12 4v16M8 20h8M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z" /> }
        @case ('eye') { <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /> }
        @case ('up') { <path d="M6 15l6-6 6 6" /> }
        @case ('down') { <path d="M6 9l6 6 6-6" /> }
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

export const GOAL_ICONS: Record<string, IconName> = {
  car: 'car',
  console: 'gamepad',
  phone: 'phone',
  travel: 'plane',
  home: 'home',
  other: 'target',
};

export const SEASON_ICONS: Record<string, IconName> = {
  ramadan: 'moon',
  aid: 'sheep',
  rentree: 'pencil',
  ete: 'sun',
};
