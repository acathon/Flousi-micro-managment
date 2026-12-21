import { Component, effect, inject, NgZone, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { URL_SCHEME } from './config';
import { DealsService } from './core/deals.service';
import { FlousiStore } from './core/flousi.store';
import { isPressable, tapFeedback } from './core/haptics';
import { BottomMenu } from './shared/bottom-menu';
import { Island } from './shared/island';

const ROUTES_FROM_WIDGET: Record<string, string> = {
  scan: '/add?scan=1',
  add: '/add',
  today: '/today',
  expenses: '/expenses',
  deals: '/deals',
  // the daily notification of the list's deals (android/.../alerts/DealAlertsWorker.java)
  list: '/deals?tab=list',
  goals: '/goals',
};

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet, Island, BottomMenu],
  template: `<ion-app><ion-router-outlet /><app-island /><app-bottom-menu /></ion-app>`,
})
export class App implements OnInit {
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly store = inject(FlousiStore);
  private readonly deals = inject(DealsService);

  constructor() {
    // Price watch: each new deals list is checked against the goals' words.
    effect(() => {
      const products = this.deals.data()?.products;
      if (products?.length) this.store.watchDeals(products);
    });
  }

  async ngOnInit(): Promise<void> {
    this.deals.load();
    if (!Capacitor.isNativePlatform()) return;
    // a light tick under the finger on every button, tab and chip
    document.addEventListener('pointerdown', (e) => isPressable(e.target) && tapFeedback(), { passive: true });
    // flousi://scan, flousi://deals … sent by the home-screen widgets
    CapApp.addListener('appUrlOpen', ({ url }) => this.zone.run(() => this.openLink(url)));
    CapApp.addListener('resume', () =>
      this.zone.run(() => {
        this.store.checkDay();
        this.deals.load();
      }),
    );
    const launch = await CapApp.getLaunchUrl();
    if (launch?.url) this.openLink(launch.url);
  }

  private openLink(url: string): void {
    if (!url.startsWith(`${URL_SCHEME}://`)) return;
    const target = ROUTES_FROM_WIDGET[url.slice(URL_SCHEME.length + 3).replace(/\/$/, '')];
    if (target) this.router.navigateByUrl(target);
  }
}
