import { Injectable } from '@angular/core';
import { Capacitor, registerPlugin } from '@capacitor/core';

/** Native side: android/app/src/main/java/tn/flousi/app/widget/FlousiWidgetPlugin.java */
interface FlousiWidgetPlugin {
  update(options: { data: string }): Promise<void>;
}

const FlousiWidget = registerPlugin<FlousiWidgetPlugin>('FlousiWidget');

/**
 * Sends a small, already formatted summary to the home-screen widgets.
 * The widgets never compute anything: they show what the app last sent,
 * so numbers and languages always match the app.
 */
@Injectable({ providedIn: 'root' })
export class WidgetBridge {
  private payload: Record<string, unknown> = {};
  private timer?: ReturnType<typeof setTimeout>;

  update(part: Record<string, unknown>): void {
    this.payload = { ...this.payload, ...part, updatedAt: new Date().toISOString() };
    if (Capacitor.getPlatform() !== 'android') return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      FlousiWidget.update({ data: JSON.stringify(this.payload) }).catch((err) => console.warn('widget update failed', err));
    }, 300);
  }
}
