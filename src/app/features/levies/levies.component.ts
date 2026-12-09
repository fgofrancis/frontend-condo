import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ModalComponent } from '../../shared/modal.component';
import { MoneyPipe } from '../../shared/money.pipe';
import { PagerComponent } from '../../shared/pager.component';
import { DISTRIBUTIONS, LevyDetail, LevySummary, LeviesApi } from './levies.api';
import { LevyFormComponent } from './levy-form.component';

@Component({
  selector: 'app-levies',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, PagerComponent, MoneyPipe, LevyFormComponent],
  template: `
    <div class="page-head">
      <div><h1>Cuotas extraordinarias</h1><p>Aportes aprobados por el condominio (reparaciones, falta de fondos…). Se cobran como cuotas y siguen las mismas reglas de pagos.</p></div>
      @if (auth.hasRole('ADMIN')) { <button class="btn btn-primary" (click)="formOpen.set(true)">Nueva cuota extraordinaria</button> }
    </div>

    <div class="card">
      @if (loading()) { <div style="padding:20px"><div class="skeleton"></div></div> }
      @else if (!items().length) {
        <div class="empty"><strong>Aún no hay cuotas extraordinarias</strong>
          @if (auth.hasRole('ADMIN')) { Crea una para cobrar un aporte a los propietarios. }</div>
      } @else {
        <div class="table-wrap"><table>
          <thead><tr><th>Aporte</th><th>Reparto</th><th class="num">Total</th><th class="num">Cobrado</th><th class="num">Pendiente</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (l of items(); track l.id) {
              <tr [class.voided]="l.status === 'CANCELLED'">
                <td><strong>{{ l.name }}</strong><div class="muted">{{ l.apartmentsCount }} apartamentos · {{ l.installments }} cuota(s) desde {{ l.firstDueDate }}</div></td>
                <td>{{ dist[l.distribution].label }}</td>
                <td class="num">{{ l.totalAmount | money }}</td>
                <td class="num credit">{{ l.collected | money }}
                  <div class="muted" style="font-size:.8rem">{{ pct(l) }}%</div></td>
                <td class="num" [class.debt]="l.pending > 0">{{ l.pending | money }}</td>
                <td><span class="badge" [class.badge-ok]="l.status === 'ACTIVE'" [class.badge-mute]="l.status === 'CANCELLED'">{{ l.status === 'ACTIVE' ? 'Vigente' : 'Anulada' }}</span></td>
                <td class="row-actions"><button class="btn-text" (click)="open(l)">Detalle</button></td>
              </tr>
            }
          </tbody></table></div>
        <app-pager [page]="page()" [totalPages]="totalPages()" (go)="load($event)" />
      }
    </div>

    @if (formOpen()) { <app-levy-form (closed)="formOpen.set(false)" (created)="formOpen.set(false); load(0)" /> }

    @if (detail(); as d) {
      <app-modal [title]="d.summary.name" (closed)="detail.set(null)">
        @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
        <p style="margin-top:0" class="muted">{{ d.summary.description }}
          @if (d.summary.approvalReference) { <br>Aprobación: {{ d.summary.approvalReference }} }
          <br>Creada por {{ d.summary.createdBy }} · {{ d.summary.createdAt.slice(0, 10) }}
          @if (d.summary.applyLateFee) { · con mora }</p>
        <dl class="kpis">
          <div class="kpi"><dt>Facturado</dt><dd>{{ d.summary.billed | money }}</dd></div>
          <div class="kpi"><dt>Cobrado</dt><dd class="credit">{{ d.summary.collected | money }}</dd></div>
          <div class="kpi"><dt>Pendiente</dt><dd [class.debt]="d.summary.pending > 0">{{ d.summary.pending | money }}</dd></div>
        </dl>
        <div class="card table-wrap" style="max-height:260px;overflow:auto"><table>
          <thead><tr><th>Apartamento</th><th class="num">Asignado</th><th class="num">Pagado</th><th class="num">Pendiente</th></tr></thead>
          <tbody>@for (r of d.rows; track r.apartmentId) {
            <tr><td><strong>{{ r.apartmentCode }}</strong><div class="muted">{{ r.ownerName }}</div></td>
              <td class="num">{{ r.assigned | money }}</td><td class="num">{{ r.paid | money }}</td>
              <td class="num" [class.debt]="r.pending > 0">{{ r.pending | money }}</td></tr>
          }</tbody></table></div>

        @if (d.summary.status === 'CANCELLED') {
          <div class="form-error" style="margin-top:12px">Anulada por {{ d.summary.cancelledBy }}. Motivo: {{ d.summary.cancelReason }}</div>
        } @else if (auth.hasRole('ADMIN')) {
          @if (!cancelling()) {
            <div class="modal-foot"><button class="btn btn-ghost" (click)="detail.set(null)">Cerrar</button>
              <button class="btn btn-danger" (click)="cancelling.set(true)">Anular cuota extraordinaria</button></div>
          } @else {
            <form [formGroup]="cancelForm" (ngSubmit)="confirmCancel(d)" novalidate style="margin-top:14px">
              <div class="field"><label for="cr">Motivo de la anulación</label>
                <textarea id="cr" rows="2" formControlName="reason" [class.invalid]="cancelForm.touched && cancelForm.invalid"></textarea>
                @if (cancelForm.touched && cancelForm.invalid) { <span class="err">Explica el motivo (mínimo 5 caracteres)</span> }
                <span class="hint">Solo es posible si ninguna cuota tiene pagos aplicados.</span></div>
              <div class="modal-foot"><button type="button" class="btn btn-ghost" (click)="cancelling.set(false)">Volver</button>
                <button class="btn btn-danger" [disabled]="saving()">{{ saving() ? 'Anulando…' : 'Confirmar anulación' }}</button></div>
            </form>
          }
        } @else {
          <div class="modal-foot"><button class="btn btn-ghost" (click)="detail.set(null)">Cerrar</button></div>
        }
      </app-modal>
    }`,
})
export class LeviesComponent implements OnInit {
  auth = inject(AuthService);
  private api = inject(LeviesApi);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  dist = DISTRIBUTIONS;
  items = signal<LevySummary[]>([]); page = signal(0); totalPages = signal(0); loading = signal(true);
  formOpen = signal(false); detail = signal<LevyDetail | null>(null); cancelling = signal(false);
  saving = signal(false); error = signal('');
  cancelForm = this.fb.nonNullable.group({ reason: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(300)]] });

  ngOnInit() { this.load(0); }
  pct(l: LevySummary) { return l.billed > 0 ? Math.round((l.collected / l.billed) * 100) : 0; }

  load(page: number) {
    this.loading.set(true);
    this.api.list(page).subscribe({
      next: r => { this.items.set(r.content); this.page.set(r.page.number); this.totalPages.set(r.page.totalPages); this.loading.set(false); },
      error: e => { this.loading.set(false); this.toast.error(errorMessage(e)); },
    });
  }

  open(l: LevySummary) {
    this.error.set(''); this.cancelling.set(false); this.cancelForm.reset({ reason: '' });
    this.api.get(l.id).subscribe({ next: d => this.detail.set(d), error: e => this.toast.error(errorMessage(e)) });
  }

  confirmCancel(d: LevyDetail) {
    if (this.cancelForm.invalid) { this.cancelForm.markAllAsTouched(); return; }
    this.saving.set(true); this.error.set('');
    this.api.cancel(d.summary.id, this.cancelForm.getRawValue().reason).subscribe({
      next: nd => { this.saving.set(false); this.cancelling.set(false); this.detail.set(nd); this.toast.ok('Cuota extraordinaria anulada'); this.load(this.page()); },
      error: e => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
