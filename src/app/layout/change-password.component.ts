import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../core/auth.service';
import { errorMessage } from '../core/models';
import { ToastService } from '../core/toast.service';
import { ModalComponent } from '../shared/modal.component';
import { PASSWORD_PATTERN } from '../shared/password';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal title="Cambiar contraseña" (closed)="closed.emit()">
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
        <div class="form-grid">
          <div class="field full"><label for="cp">Contraseña actual</label>
            <input id="cp" type="password" autocomplete="current-password" formControlName="currentPassword"></div>
          <div class="field full"><label for="np">Nueva contraseña</label>
            <input id="np" type="password" autocomplete="new-password" formControlName="newPassword" [class.invalid]="bad('newPassword')">
            <span class="hint">Mínimo 12 caracteres, con letras y números.</span>
            @if (bad('newPassword')) { <span class="err">No cumple los requisitos</span> }</div>
          <div class="field full"><label for="rp">Repite la nueva contraseña</label>
            <input id="rp" type="password" autocomplete="new-password" formControlName="repeat" [class.invalid]="mismatch()">
            @if (mismatch()) { <span class="err">Las contraseñas no coinciden</span> }</div>
        </div>
        <p class="muted">Por seguridad se cerrarán todas tus sesiones y tendrás que entrar de nuevo.</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Cambiar contraseña' }}</button>
        </div>
      </form>
    </app-modal>`,
})
export class ChangePasswordComponent {
  @Output() closed = new EventEmitter<void>();
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  saving = signal(false); error = signal('');
  form = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.pattern(PASSWORD_PATTERN)]],
    repeat: ['', Validators.required],
  });
  bad(c: 'newPassword') { const x = this.form.controls[c]; return x.invalid && (x.touched || x.dirty); }
  mismatch() { const f = this.form.controls; return f.repeat.dirty && f.repeat.value !== f.newPassword.value; }

  save() {
    if (this.form.invalid || this.mismatch()) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.http.post('/api/account/password', { currentPassword, newPassword }).subscribe({
      next: () => { this.toast.ok('Contraseña cambiada. Inicia sesión de nuevo.'); this.auth.logout(); },
      error: e => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
