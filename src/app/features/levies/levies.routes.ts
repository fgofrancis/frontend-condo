import { Routes } from '@angular/router';
export const ROUTES: Routes = [{ path: '', loadComponent: () => import('./levies.component').then(m => m.LeviesComponent) }];
