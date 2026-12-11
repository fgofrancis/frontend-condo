import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { ChangePasswordComponent } from './change-password.component';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ChangePasswordComponent],
  template: `
    <div class="topbar">
      <button class="icon-btn" aria-label="Abrir menú" (click)="open.set(true)">☰</button>
      <strong>{{ auth.user()?.tenantName }}</strong>
    </div>
    <div class="shell">
      @if (open()) { <div class="scrim" (click)="open.set(false)"></div> }
      <aside class="side" [class.open]="open()">
        <div class="brand">{{ auth.user()?.tenantName }}<small>{{ auth.isPlatform() ? 'Gestión de la plataforma' : (auth.isOwner() ? 'Portal del propietario' : 'Administración de condominio') }}</small></div>
        <nav class="nav" (click)="open.set(false)">
          @if (auth.isPlatform()) {
            <a routerLink="/platform/tenants" routerLinkActive="active">Condominios</a>
          } @else if (auth.isOwner()) {
            <a routerLink="/portal" routerLinkActive="active">Mi cuenta</a>
          } @else {
            <a routerLink="/apartments" routerLinkActive="active">Apartamentos</a>
            <a routerLink="/owners" routerLinkActive="active">Propietarios</a>
            <a routerLink="/fees" routerLinkActive="active">Cuotas</a>
            <a routerLink="/levies" routerLinkActive="active">Cuotas extraordinarias</a>
            <a routerLink="/payments" routerLinkActive="active">Pagos</a>
            <a routerLink="/statements" routerLinkActive="active">Estados de cuenta</a>
          }
        </nav>
        <div class="side-foot">
          <strong>{{ auth.user()?.fullName }}</strong>
          <span>{{ roleLabel() }}</span><br>
          @if (!auth.isPlatform()) { <button class="btn-link" (click)="pwOpen.set(true)">Cambiar contraseña</button><br> }
          <button class="btn-link" (click)="auth.logout()">Cerrar sesión</button>
        </div>
      </aside>
      <main class="main"><router-outlet /></main>
    </div>
    @if (pwOpen()) { <app-change-password (closed)="pwOpen.set(false)" /> }`,
})
export class ShellComponent {
  auth = inject(AuthService);
  open = signal(false); pwOpen = signal(false);
  roleLabel = () => ({ ADMIN: 'Administrador', TREASURER: 'Tesorería', VIEWER: 'Solo lectura', OWNER: 'Propietario', PLATFORM_ADMIN: 'Operador de plataforma' } as const)[this.auth.user()?.role ?? 'VIEWER'];
}
