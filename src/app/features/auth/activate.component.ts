import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/models';
import { PASSWORD_PATTERN } from '../../shared/password';

interface ActivationInfo { email: string; ownerName: string; tenantName: string; tenantCode: string; }

/** Pantalla pública: el propietario define su contraseña con el enlace de un solo uso que recibió. */
@Component({
  selector: 'app-activate',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="login">
      <section class="login-art">
        <strong>Condominio</strong>
        <div><h1>Tu portal de propietario.</h1><p>Consulta tu saldo, tus cuotas, tus pagos y tu estado de cuenta cuando quieras.</p></div>
        <span></span>
      </section>
      <section class="login-form">
        @if (loading()) { <div class="skeleton" style="width:240px"></div> }
        @else if (done()) {
          <div style="width:min(380px,100%)">
            <h2>Cuenta activada</h2>
            <p>Ya puedes iniciar sesión con tu correo y la contraseña que acabas de crear.</p>
            @if (info(); as i) { <p class="muted">Código del condominio: <strong>{{ i.tenantCode }}</strong></p> }
            <button class="btn btn-primary" (click)="goLogin()">Ir a iniciar sesión</button>
          </div>
        } @else if (!info()) {
          <div style="width:min(380px,100%)"><h2>Enlace no válido</h2>
            <div class="form-error" role="alert">{{ error() }}</div>
            <button class="btn btn-ghost" (click)="goLogin()">Ir a iniciar sesión</button></div>
        } @else {
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <h2>Crea tu contraseña</h2>
            <p class="muted" style="margin:0">{{ info()!.ownerName }} · {{ info()!.tenantName }}<br>Usuario: <strong>{{ info()!.email }}</strong></p>
            @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
            <div class="field"><label for="p">Contraseña</label>
              <input id="p" type="password" formControlName="password" autocomplete="new-password" [class.invalid]="bad('password')">
              <span class="hint">Mínimo 12 caracteres, con letras y números.</span>
              @if (bad('password')) { <span class="err">No cumple los requisitos</span> }</div>
            <div class="field"><label for="c">Repite la contraseña</label>
              <input id="c" type="password" formControlName="confirm" autocomplete="new-password" [class.invalid]="mismatch()">
              @if (mismatch()) { <span class="err">Las contraseñas no coinciden</span> }</div>
            <button class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Activar mi cuenta' }}</button>
          </form>
        }
      </section>
    </div>`,
})
export class ActivateComponent implements OnInit {
  @Input() token?: string;   // ?token=... (withComponentInputBinding)
  private http = inject(HttpClient);
  private router = inject(Router);
  private fb = inject(FormBuilder);
  private tk = '';   // copia propia: el binding de la ruta vacía `token` al quitarlo de la URL
  info = signal<ActivationInfo | null>(null); loading = signal(true); saving = signal(false); done = signal(false); error = signal('');
  form = this.fb.nonNullable.group({
    password: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]], confirm: ['', Validators.required],
  });

  ngOnInit() {
    const t = this.token;
    // El token solo vive en la URL de entrada; se quita de la barra de direcciones para que no quede en el historial.
    if (t) this.router.navigate([], { queryParams: {}, replaceUrl: true });
    if (!t) { this.loading.set(false); this.error.set('Falta el enlace de activación.'); return; }
    this.tk = t;
    this.http.post<ActivationInfo>('/api/auth/activation/check', { token: t }).subscribe({
      next: i => { this.info.set(i); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }

  bad(c: string) { const x = this.form.get(c)!; return x.invalid && (x.touched || x.dirty); }
  mismatch() { const f = this.form; return f.controls.confirm.touched && f.controls.confirm.value !== f.controls.password.value; }
  goLogin() { this.router.navigateByUrl('/login'); }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.mismatch()) return;
    this.saving.set(true); this.error.set('');
    this.http.post<ActivationInfo>('/api/auth/activate', { token: this.tk, password: this.form.controls.password.value }).subscribe({
      next: i => { this.saving.set(false); this.info.set(i); this.done.set(true); localStorage.setItem('condo.tenant', i.tenantCode); },
      error: e => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
