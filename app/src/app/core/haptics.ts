import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/** Light touch feedback on the phone; nothing in the browser. Failures are ignored. */
const native = () => Capacitor.isNativePlatform();

let last = 0;

/** A light tick when a button, tab or chip is pressed (at most one every 80 ms). */
export function tapFeedback(): void {
  const now = Date.now();
  if (!native() || now - last < 80) return;
  last = now;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
}

/** A short double pulse when something is saved. */
export function successFeedback(): void {
  if (native()) Haptics.notification({ type: NotificationType.Success }).catch(() => undefined);
}

/** A firmer pulse for a warning, like going over today's budget. */
export function warningFeedback(): void {
  if (native()) Haptics.notification({ type: NotificationType.Warning }).catch(() => undefined);
}

const PRESSABLE = 'button, a[href], [role="button"], [role="tab"], ion-segment-button, select, input[type="checkbox"], input[type="radio"], .tap';

/** Whether a press on this element should give a tick. */
export function isPressable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const el = target.closest(PRESSABLE);
  return !!el && !el.matches(':disabled, [aria-disabled="true"]');
}
