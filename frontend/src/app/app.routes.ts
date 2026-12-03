import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/storefront/storefront.component').then((m) => m.StorefrontComponent)
  },
  {
    path: '**',
    redirectTo: ''
  }
];
