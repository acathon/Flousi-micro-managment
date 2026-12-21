import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { FlousiStore } from './core/flousi.store';

/** Everything but welcome, setup, deals and catalogues needs a salary plan first: without one, the welcome screens come first. */
const hasPlan = () => (inject(FlousiStore).plan() ? true : inject(Router).createUrlTree(['/welcome']));

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'today' },
  { path: 'welcome', loadComponent: () => import('./pages/welcome.page').then((m) => m.WelcomePage) },
  { path: 'setup', loadComponent: () => import('./pages/setup.page').then((m) => m.SetupPage) },
  { path: 'today', canActivate: [hasPlan], loadComponent: () => import('./pages/today.page').then((m) => m.TodayPage) },
  { path: 'coach', canActivate: [hasPlan], loadComponent: () => import('./pages/coach.page').then((m) => m.CoachPage) },
  { path: 'assistant', canActivate: [hasPlan], loadComponent: () => import('./pages/assistant.page').then((m) => m.AssistantPage) },
  { path: 'add', canActivate: [hasPlan], loadComponent: () => import('./pages/add.page').then((m) => m.AddPage) },
  { path: 'expenses', canActivate: [hasPlan], loadComponent: () => import('./pages/expenses.page').then((m) => m.ExpensesPage) },
  { path: 'deals', loadComponent: () => import('./pages/deals.page').then((m) => m.DealsPage) },
  { path: 'catalogue/:id', loadComponent: () => import('./pages/catalogue.page').then((m) => m.CataloguePage) },
  { path: 'goals', canActivate: [hasPlan], loadComponent: () => import('./pages/goals.page').then((m) => m.GoalsPage) },
  { path: 'goals/:id', canActivate: [hasPlan], loadComponent: () => import('./pages/goal.page').then((m) => m.GoalPage) },
  { path: 'tools/car', loadComponent: () => import('./pages/car.page').then((m) => m.CarPage) },
  { path: 'tools/jam3iya', loadComponent: () => import('./pages/jam3iya.page').then((m) => m.Jam3iyaPage) },
  { path: 'salary', canActivate: [hasPlan], loadComponent: () => import('./pages/salary.page').then((m) => m.SalaryPage) },
  { path: 'settings', canActivate: [hasPlan], loadComponent: () => import('./pages/settings.page').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: 'today' },
];
