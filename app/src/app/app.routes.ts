import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { FlousiStore } from './core/flousi.store';

/** Everything but setup, deals and catalogues needs a salary plan first. */
const hasPlan = () => (inject(FlousiStore).plan() ? true : inject(Router).createUrlTree(['/setup']));

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  { path: 'setup', loadComponent: () => import('./pages/setup.page').then((m) => m.SetupPage) },
  { path: 'today', canActivate: [hasPlan], loadComponent: () => import('./pages/today.page').then((m) => m.TodayPage) },
  { path: 'coach', canActivate: [hasPlan], loadComponent: () => import('./pages/coach.page').then((m) => m.CoachPage) },
  { path: 'add', canActivate: [hasPlan], loadComponent: () => import('./pages/add.page').then((m) => m.AddPage) },
  { path: 'expenses', canActivate: [hasPlan], loadComponent: () => import('./pages/expenses.page').then((m) => m.ExpensesPage) },
  { path: 'deals', loadComponent: () => import('./pages/deals.page').then((m) => m.DealsPage) },
  { path: 'catalogue/:id', loadComponent: () => import('./pages/catalogue.page').then((m) => m.CataloguePage) },
  { path: 'settings', canActivate: [hasPlan], loadComponent: () => import('./pages/settings.page').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: 'today' },
];
