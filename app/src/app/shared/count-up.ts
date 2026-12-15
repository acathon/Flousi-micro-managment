import { Directive, effect, ElementRef, inject, input, OnDestroy } from '@angular/core';

/**
 * Counts a number up to its new value in 600 ms (subtle motion from the design).
 * People who ask their phone for reduced motion see the final value at once.
 */
@Directive({ selector: '[appCountUp]' })
export class CountUp implements OnDestroy {
  readonly appCountUp = input.required<number>();
  readonly countFormat = input<(n: number) => string>((n) => String(n));

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private shown: number | null = null;
  private frame = 0;

  constructor() {
    effect(() => this.animate(this.appCountUp(), this.countFormat()));
  }

  private animate(target: number, format: (n: number) => string): void {
    cancelAnimationFrame(this.frame);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const from = this.shown ?? 0;
    if (reduce || from === target) {
      this.paint(target, format);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 600);
      const eased = 1 - Math.pow(1 - t, 3);
      this.paint(t < 1 ? from + (target - from) * eased : target, format);
      if (t < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private paint(value: number, format: (n: number) => string): void {
    this.shown = value;
    this.el.nativeElement.textContent = format(value);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
