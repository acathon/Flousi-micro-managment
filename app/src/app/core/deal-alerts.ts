import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Native side: android/app/src/main/java/tn/flousi/app/alerts/DealAlertsPlugin.java */
interface FlousiAlertsPlugin {
  configure(options: { data: string }): Promise<void>;
  permission(): Promise<{ state: AlertPermission }>;
  askPermission(): Promise<{ state: AlertPermission }>;
  test(): Promise<void>;
}

export type AlertPermission = 'granted' | 'denied' | 'prompt';

/** What the Android side needs to build the notification on its own, app closed. */
export interface AlertsConfig {
  on: boolean;
  /** local HH:mm */
  time: string;
  /** the list, as typed */
  items: string[];
  dealsUrl: string;
  decimalSep: string;
  /** store slug → name */
  stores: Record<string, string>;
  /** already translated: title, titleOne, more, line, lineOff, empty, testEmpty, channel, channelNote */
  texts: Record<string, string>;
}

const FlousiAlerts = registerPlugin<FlousiAlertsPlugin>('FlousiAlerts');

/**
 * The daily notification of the list's best deals. Android only: a background job reads the
 * day's deals (the GitHub copy, config.ts) at the chosen time, even with the app closed,
 * and posts one notification when something on the list is on promotion.
 */
@Injectable({ providedIn: 'root' })
export class DealAlerts {
  readonly supported = Capacitor.getPlatform() === 'android';
  private last = '';

  /** Sends the settings to the phone; does nothing when they have not changed. */
  async configure(config: AlertsConfig): Promise<void> {
    if (!this.supported) return;
    const data = JSON.stringify(config);
    if (data === this.last) return;
    this.last = data;
    await FlousiAlerts.configure({ data }).catch((err) => {
      this.last = '';
      console.warn('alerts not configured', err);
    });
  }

  async permission(): Promise<AlertPermission> {
    if (!this.supported) return 'denied';
    return (await FlousiAlerts.permission()).state;
  }

  /** Shows Android's question (Android 13 and later) when it has not been answered yet. */
  async askPermission(): Promise<AlertPermission> {
    if (!this.supported) return 'denied';
    return (await FlousiAlerts.askPermission()).state;
  }

  /** Builds today's notification now, so the user can see what it looks like. */
  async test(): Promise<void> {
    if (this.supported) await FlousiAlerts.test();
  }
}
