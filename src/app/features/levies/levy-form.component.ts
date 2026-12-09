import { Component, EventEmitter, OnInit, Output, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ModalComponent } from '../../shared/modal.component';
import { MoneyPipe } from '../../shared/money.pipe';
import { Apartment, ApartmentsApi } from '../apartments/apartments.api';
import { DISTRIBUTIONS, Distribution, LevyInput, LevyPreview, LeviesApi } from './levies.api';

@Component({
  selector: 'app-levy-form',
  standalone: true,
  imports: [ReactiveFormsModule, ModalComponent, MoneyPipe],
  template: `
    <app-modal title="Nueva cuota extraordinaria" (closed)="closed.emit()">
      <form [formGroup]="form" (ngSubmit)="calculate()" novalidate>
        @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
        <div class="form-grid">
          <div class="field full"><label for="n">Nombre / motivo</label>
            <input id="n" formControlName="name" placeholder="Reparación del ascensor" [class.invalid]="bad('name')">
            @if (bad('name')) { <span class="err">Escribe el nombre</span> }</div>
          <div class="field full"><label for="d">Descripción (opcional)</label><input id="d" formControlName="description"></div>
          <div class="field full"><label for="ar">Aprobación (opcional)</label>
            <input id="ar" formControlName="approvalReference" placeholder="Acta de asamblea del 15/11/2026">
            <span class="hint">Deja constancia de quién autorizó el cobro.</span></div>

          <div class="field full"><label for="di">Cómo se reparte</label>
            <select id="di" formControlName="distribution">@for (k of keys; track k) { <option [value]="k">{{ dist[k].label }}</option> }</select>
            <span class="hint">{{ dist[distribution()].help }}</span></div>
          <div class="field"><label for="am">{{ dist[distribution()].amountLabel }}</label>
            <input id="am" type="number" step="0.01" min="0" inputmode="decimal" formControlName="amount" [class.invalid]="bad('amount')">
            @if (bad('amount')) { <span class="err">Indica un monto mayor que cero</span> }</div>
          <div class="field"><label for="in">Número de cuotas</label>
            <input id="in" type="number" min="1" max="36" formControlName="installments" [class.invalid]="bad('installments')">
            <span class="hint">1 = un solo pago; más = mensualidades.</span></div>
          <div class="field"><label for="fd">Primer vencimiento</label>
            <input id="fd" type="date" formControlName="firstDueDate" [class.invalid]="bad('firstDueDate')"></div>
          <label class="check" style="align-self:end"><input type="checkbox" formControlName="applyLateFee"> Aplicar mora si se vence</label>
        </div>

        <fieldset style="border:1px solid var(--line);border-radius:8px;margin:16px 0 0;padding:12px">
          <legend class="muted" style="font-size:.85rem;padding:0 6px">Apartamentos a cobrar</legend>
          <label class="check"><input type="radio" name="scope" [checked]="scope() === 'all'" (change)="setScope('all')"> Todos los apartamentos activos</label>
          <label class="check"><input type="radio" name="scope" [checked]="scope() === 'some'" (change)="setScope('some')"> Elegir apartamentos</label>
          @if (scope() === 'some') {
            <div class="actions" style="margin:6px 0">
              <input type="search" placeholder="Filtrar por código o propietario" style="flex:1" (input)="filter.set($any($event.target).value.toLowerCase())">
              <button type="button" class="btn btn-ghost btn-sm" (click)="selectAll()">Todos</button>
              <button type="button" class="btn btn-ghost btn-sm" (click)="selected.set(emptySet()); invalidate()">Ninguno</button>
            </div>
            <div style="max-height:160px;overflow:auto">
              @for (a of visible(); track a.id) {
                <label class="check"><input type="checkbox" [checked]="selected().has(a.id)" (change)="toggle(a.id)"> {{ a.code }} · {{ a.ownerName }}</label>
              }
            </div>
            <span class="hint">{{ selected().size }} seleccionados</span>
          }
        </fieldset>

        <div class="actions" style="margin-top:14px">
          <button class="btn btn-ghost" [disabled]="busy()">{{ busy() && !preview() ? 'Calculando…' : 'Calcular reparto' }}</button>
        </div>

        @if (preview(); as p) {
          <dl class="kpis" style="margin-top:16px">
            <div class="kpi"><dt>Apartamentos</dt><dd>{{ p.apartments }}</dd></div>
            <div class="kpi"><dt>Total a cobrar</dt><dd>{{ p.total | money }}</dd></div>
            <div class="kpi"><dt>Por apartamento</dt><dd style="font-size:1rem">{{ p.minShare | money }}@if (p.maxShare !== p.minShare) { – {{ p.maxShare | money }} }</dd></div>
            <div class="kpi"><dt>Cuotas</dt><dd style="font-size:1rem">{{ p.installments }} · {{ p.firstDue }}@if (p.installments > 1) { → {{ p.lastDue }} }</dd></div>
          </dl>
          <div class="card table-wrap" style="max-height:200px;overflow:auto"><table>
            <thead><tr><th>Apartamento</th><th class="num">Le corresponde</th><th class="num">Cada cuota</th></tr></thead>
            <tbody>@for (r of p.rows; track r.apartmentId) {
              <tr><td><strong>{{ r.apartmentCode }}</strong><div class="muted">{{ r.ownerName }}</div></td>
                <td class="num">{{ r.share | money }}</td><td class="num">{{ r.firstInstallment | money }}</td></tr>
            }</tbody></table></div>
          @if (p.truncated) { <p class="muted">Se muestran los primeros {{ p.rows.length }} apartamentos.</p> }
          <p class="muted" style="font-size:.88rem">Se generarán todas las cuotas ahora. Si algún apartamento tiene saldo a favor, se le aplicará automáticamente.</p>
          <label class="check"><input type="checkbox" (change)="confirmed.set($any($event.target).checked)"> Confirmo el reparto y quiero cobrarlo a estos apartamentos</label>
        }

        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
          <button type="button" class="btn btn-primary" [disabled]="!preview() || !confirmed() || busy()" (click)="create()">
            {{ busy() && preview() ? 'Generando…' : 'Crear y generar cuotas' }}</button>
        </div>
      </form>
    </app-modal>`,
})
export class LevyFormComponent implements OnInit {
  @Output() closed = new EventEmitter<void>();
  @Output() created = new EventEmitter<void>();
  private api = inject(LeviesApi);
  private apartmentsApi = inject(ApartmentsApi);
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  dist = DISTRIBUTIONS; keys = Object.keys(DISTRIBUTIONS) as Distribution[];
  apartments = signal<Apartment[]>([]); selected = signal<Set<string>>(new Set()); filter = signal('');
  scope = signal<'all' | 'some'>('all'); preview = signal<LevyPreview | null>(null);
  busy = signal(false); error = signal(''); confirmed = signal(false);
  distribution = signal<Distribution>('FIXED_PER_APARTMENT');
  visible = computed(() => this.apartments().filter(a => !this.filter() || a.code.toLowerCase().includes(this.filter()) || a.ownerName.toLowerCase().includes(this.filter())));

  form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(100)]], description: [''], approvalReference: [''],
    distribution: ['FIXED_PER_APARTMENT' as Distribution, Validators.required],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    installments: [1, [Validators.required, Validators.min(1), Validators.max(36)]],
    firstDueDate: ['', Validators.required], applyLateFee: [false],
  });

  ngOnInit() {
    this.form.valueChanges.subscribe(() => { this.distribution.set(this.form.controls.distribution.value); this.invalidate(); });
    this.loadApartments(0);
  }
  private loadApartments(page: number) {   // trae todas las páginas (para poder elegir cualquier apartamento)
    this.apartmentsApi.list('', false, page, 100).subscribe(r => {
      this.apartments.update(l => [...l, ...r.content.filter(a => a.active)]);
      if (page + 1 < r.page.totalPages) this.loadApartments(page + 1);
    });
  }

  bad(c: string) { const x = this.form.get(c)!; return x.invalid && (x.touched || x.dirty); }
  emptySet() { return new Set<string>(); }
  invalidate() { this.preview.set(null); this.confirmed.set(false); }
  setScope(s: 'all' | 'some') { this.scope.set(s); this.invalidate(); }
  toggle(id: string) { this.selected.update(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }); this.invalidate(); }
  selectAll() { this.selected.set(new Set(this.visible().map(a => a.id))); this.invalidate(); }

  private input(): LevyInput | null {
    if (this.form.invalid) { this.form.markAllAsTouched(); return null; }
    if (this.scope() === 'some' && this.selected().size === 0) { this.error.set('Selecciona al menos un apartamento'); return null; }
    const v = this.form.getRawValue();
    return { ...v, amount: Number(v.amount), installments: Number(v.installments),
             apartmentIds: this.scope() === 'all' ? null : [...this.selected()] };
  }

  calculate() {
    const body = this.input(); if (!body) return;
    this.busy.set(true); this.error.set(''); this.preview.set(null); this.confirmed.set(false);
    this.api.preview(body).subscribe({
      next: p => { this.busy.set(false); this.preview.set(p); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e)); },
    });
  }

  create() {
    const body = this.input(); if (!body || !this.preview() || !this.confirmed()) return;
    this.busy.set(true); this.error.set('');
    this.api.create(body).subscribe({
      next: () => { this.busy.set(false); this.toast.ok('Cuota extraordinaria creada'); this.created.emit(); },
      error: e => { this.busy.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
