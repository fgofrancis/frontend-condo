import { Routes } from '@angular/router';
export const ROUTES: Routes = [{ path: '', loadComponent: () => import('./portal.component').then(m => m.PortalComponent) }];
