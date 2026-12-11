import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isLoggedIn() ? true : inject(Router).createUrlTree(['/login']);
};

/** Rutas del personal del condominio: ni el operador de plataforma ni el propietario entran. */
export const tenantGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isPlatform()) return inject(Router).createUrlTree(['/platform/tenants']);
  if (auth.isOwner()) return inject(Router).createUrlTree(['/portal']);
  return true;
};

/** Rutas de plataforma: solo PLATFORM_ADMIN. La autorización real es del backend. */
export const platformGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isPlatform() ? true : inject(Router).createUrlTree(['/']);
};

/** Portal: solo propietarios. */
export const ownerGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isOwner() ? true : inject(Router).createUrlTree(['/']);
};

/** Redirige la raíz a la pantalla de inicio que corresponde al tipo de usuario. */
export const homeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return inject(Router).createUrlTree([auth.isPlatform() ? '/platform/tenants' : auth.isOwner() ? '/portal' : '/apartments']);
};
