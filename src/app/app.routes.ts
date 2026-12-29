import { Routes } from '@angular/router';
import { Shop } from './shop/shop';

export const routes: Routes = [
  { path: '', component: Shop, title: 'ARES 3D Studio — Custom 3D Prints' },
  {
    path: 'admin',
    loadComponent: () => import('./admin/admin').then((m) => m.Admin),
    title: 'Admin — ARES 3D Studio',
  },
  { path: '**', redirectTo: '' },
];
