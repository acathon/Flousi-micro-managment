import { AnimationBuilder, createAnimation } from '@ionic/angular';

const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

/**
 * Page change: the new page slides in a little and fades in, the old one drifts and fades out.
 * Tab changes (root) only cross-fade. Mirrored in Arabic; instant for people who ask
 * their phone for reduced motion.
 */
export const flousiNavAnimation: AnimationBuilder = (_base: unknown, opts: {
  enteringEl: HTMLElement;
  leavingEl?: HTMLElement;
  direction?: string;
}) => {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = opts.direction === 'root';
  const back = opts.direction === 'back';
  const side = document.documentElement.dir === 'rtl' ? -1 : 1;
  const inFrom = (back ? -20 : 28) * side;
  const outTo = (back ? 28 : -20) * side;

  const all = createAnimation()
    .duration(reduce ? 0 : root ? 200 : 300)
    .easing(EASE);

  const entering = createAnimation()
    .addElement(opts.enteringEl)
    .beforeRemoveClass('ion-page-invisible')
    .fromTo('opacity', '0', '1');
  if (!root) entering.fromTo('transform', `translateX(${inFrom}px)`, 'translateX(0)');
  all.addAnimation(entering);

  if (opts.leavingEl) {
    const leaving = createAnimation().addElement(opts.leavingEl).fromTo('opacity', '1', '0');
    if (!root) leaving.fromTo('transform', 'translateX(0)', `translateX(${outTo}px)`);
    all.addAnimation(leaving);
  }
  return all;
};
