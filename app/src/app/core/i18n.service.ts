import { Injectable, signal } from '@angular/core';
import { addDays } from './dates';
import { ar } from './i18n/ar';
import { en } from './i18n/en';
import { fr, Key } from './i18n/fr';
import { currencyLabel, formatDinars, formatMoney } from './money';
import { Lang } from './models';

const DICTS: Record<Lang, Record<Key, string>> = { fr, ar, en };
const LOCALES: Record<Lang, string> = { fr: 'fr-TN', ar: 'ar-TN', en: 'en-GB' };

export type Params = Record<string, string | number>;

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>('fr');

  setLang(lang: Lang): void {
    this.lang.set(lang);
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }

  /** A rate like 11.23 written the local way: 11,23 in French and Arabic, 11.23 in English. */
  pct(value: number): string {
    const text = String(value);
    return this.lang() === 'en' ? text : text.replace('.', ',');
  }

  t(key: Key, params?: Params): string {
    let text: string = DICTS[this.lang()][key] ?? fr[key] ?? key;
    if (params) {
      for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
    }
    return text;
  }

  money(value: number, decimals: 0 | 3 = 3): string {
    return formatMoney(value, this.lang(), decimals);
  }

  dinars(value: number): string {
    return formatDinars(value, this.lang());
  }

  get currency(): string {
    return currencyLabel(this.lang());
  }

  get rtl(): boolean {
    return this.lang() === 'ar';
  }

  private format(day: string, options: Intl.DateTimeFormatOptions): string {
    const [y, m, d] = day.split('-').map(Number);
    return new Intl.DateTimeFormat(LOCALES[this.lang()], { ...options, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
  }

  /** "mardi 15 décembre" */
  longDate(day: string): string {
    const text = this.format(day, { weekday: 'long', day: 'numeric', month: 'long' });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** "25 déc." */
  shortDate(day: string): string {
    return this.format(day, { day: 'numeric', month: 'short' });
  }

  /** "févr. 2027" */
  monthYear(day: string): string {
    return this.format(day, { month: 'short', year: 'numeric' });
  }

  /** "mer." / "الأربعاء" */
  weekday(day: string): string {
    return this.format(day, { weekday: 'short' }).replace('.', '');
  }

  /** "L" / "M" / "ن": one letter for a calendar header */
  weekdayNarrow(day: string): string {
    return this.format(day, { weekday: 'narrow' });
  }

  /** "mercredi" / "الأربعاء" */
  weekdayLong(day: string): string {
    return this.format(day, { weekday: 'long' });
  }

  /** "aujourd'hui", "hier" or a short date */
  relativeDay(day: string, today: string): string {
    if (day === today) return this.t('today.title');
    const rtf = new Intl.RelativeTimeFormat(LOCALES[this.lang()], { numeric: 'auto' });
    if (day === addDays(today, -1)) {
      const text = rtf.format(-1, 'day');
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    return this.shortDate(day);
  }
}
