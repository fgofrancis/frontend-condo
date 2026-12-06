import { Component, EventEmitter, OnInit, Output, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ModalComponent } from '../../shared/modal.component';
import { LateFeesApi, LateFeeType } from './late-fees.api';

@Component({
  selector: 'app-late-fee-policy',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent],
  template: `
    <app-modal title="Política de mora" (closed)="closed.emit()">
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
        <label class="check"><input type="checkbox" formControlName="enabled"> Cobrar recargo por mora en este condominio</label>

        <div class="form-grid" style="margin-top:14px">
          <div class="field"><label for="t">Tipo de recargo</label>
            <select id="t" formControlName="type">
              <option value="PERCENT">Porcentaje mensual</option><option value="FIXED">Monto fijo</option></select></div>
          <div class="field"><label for="v">{{ form.controls.type.value === 'PERCENT' ? 'Porcentaje (%)' : 'Monto (RD$)' }}</label>
            <input id="v" type="number" step="0.01" min="0" inputmode="decimal" formControlName="value" [class.invalid]="bad('value')">
            @if (bad('value')) { <span class="err">Indica un valor mayor que cero</span> }</div>
          <div class="field"><label for="g">Días de gracia</label>
            <input id="g" type="number" min="0" max="90" formControlName="graceDays" [class.invalid]="bad('graceDays')">
            <span class="hint">Días después del vencimiento antes de cobrar.</span></div>
          <div class="field"><label for="c">Tope (% de la cuota, opcional)</label>
            <input id="c" type="number" step="1" min="1" inputmode="decimal" formControlName="capPercent" placeholder="Sin tope">
            <span class="hint">Máximo de recargos acumulados por cuota.</span></div>
        </div>

        <p class="muted" style="font-size:.88rem;margin-bottom:0">
          @if (form.controls.type.value === 'PERCENT') { El porcentaje se aplica cada mes sobre lo pendiente de la cuota vencida (interés simple: nunca sobre otros recargos). }
          @else { El monto fijo se cobra una sola vez por cada cuota vencida. }
          Los saldos iniciales importados no generan mora. Cada recargo aparece como una cuota en el estado de cuenta y puede condonarse.
        </p>

        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button class="btn btn-primary" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar política' }}</button>
        </div>
      </form>
    </app-modal>`,
})
export class LateFeePolicyComponent implements OnInit {
  @Output() closed = new EventEmitter<void>();
  private api = inject(LateFeesApi);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  saving = signal(false); error = signal('');
  form = this.fb.nonNullable.group({
    enabled: [false], type: ['PERCENT' as LateFeeType], value: [2 as number | null, [Validators.required, Validators.min(0.0001)]],
    graceDays: [5, [Validators.required, Validators.min(0), Validators.max(90)]], capPercent: [null as number | null],
  });

  ngOnInit() {
    this.api.policy().subscribe({
      next: p => this.form.patchValue({ enabled: p.enabled, type: p.type, value: p.value, graceDays: p.graceDays, capPercent: p.capPercent }),
      error: e => this.error.set(errorMessage(e)),
    });
  }
  bad(c: string) { const x = this.form.get(c)!; return x.invalid && (x.touched || x.dirty); }

  save() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    const v = this.form.getRawValue();
    this.api.savePolicy({ enabled: v.enabled, type: v.type, value: Number(v.value), graceDays: Number(v.graceDays), capPercent: v.capPercent ? Number(v.capPercent) : null }).subscribe({
      next: () => { this.saving.set(false); this.toast.ok('Política de mora guardada'); this.closed.emit(); },
      error: e => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
