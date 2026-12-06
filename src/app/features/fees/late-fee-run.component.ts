import { Component, EventEmitter, OnInit, Output, inject, signal } from '@angular/core';
import { errorMessage } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ModalComponent } from '../../shared/modal.component';
import { MoneyPipe } from '../../shared/money.pipe';
import { LateFeePreview, LateFeesApi } from './late-fees.api';

@Component({
  selector: 'app-late-fee-run',
  standalone: true,
  imports: [ModalComponent, MoneyPipe],
  template: `
    <app-modal title="Recargos por mora" (closed)="closed.emit()">
      @if (error()) { <div class="form-error" role="alert">{{ error() }}</div> }
      <div class="field" style="max-width:220px">
        <label for="p">Periodo a cobrar</label>
        <input id="p" type="month" [value]="period()" [max]="current" (change)="setPeriod($any($event.target).value)">
      </div>
      <p class="muted" style="font-size:.88rem">Se muestra primero qué se cobraría; no se guarda nada hasta que confirmes. Ejecutarlo dos veces no duplica recargos.</p>

      @if (loading()) { <div class="skeleton"></div> }
      @if (!loading() && preview(); as p) {
        @if (!p.count) { <div class="empty" style="padding:20px"><strong>No hay recargos para generar</strong>Sin cuotas vencidas pendientes de recargo a la fecha {{ p.asOf }}.</div> }
        @else {
          <dl class="kpis">
            <div class="kpi"><dt>Recargos</dt><dd>{{ p.count }}</dd></div>
            <div class="kpi"><dt>Apartamentos</dt><dd>{{ p.apartments }}</dd></div>
            <div class="kpi"><dt>Total a cobrar</dt><dd class="debt">{{ p.total | money }}</dd></div>
          </dl>
          <div class="card table-wrap" style="max-height:260px;overflow:auto"><table>
            <thead><tr><th>Apartamento</th><th>Cuota vencida</th><th class="num">Pendiente</th><th class="num">Recargo</th></tr></thead>
            <tbody>
              @for (c of p.items; track c.sourceFeeId) {
                <tr><td><strong>{{ c.apartmentCode }}</strong><div class="muted">{{ c.ownerName }}</div></td>
                  <td>{{ c.sourceConcept }} {{ c.sourcePeriod }}<div class="muted">vence {{ c.sourceDue }}</div></td>
                  <td class="num">{{ c.base | money }}</td><td class="num debt">{{ c.amount | money }}</td></tr>
              }
            </tbody></table></div>
          @if (p.truncated) { <p class="muted">Se muestran los primeros {{ p.items.length }} recargos.</p> }
        }
      }

      <div class="modal-foot">
        <button class="btn btn-ghost" (click)="closed.emit()">Cancelar</button>
        <button class="btn btn-primary" [disabled]="!preview()?.count || saving()" (click)="generate()">
          {{ saving() ? 'Generando…' : 'Generar ' + (preview()?.count ?? 0) + ' recargos' }}</button>
      </div>
    </app-modal>`,
})
export class LateFeeRunComponent implements OnInit {
  @Output() closed = new EventEmitter<void>();
  @Output() generated = new EventEmitter<void>();
  private api = inject(LateFeesApi);
  private toast = inject(ToastService);
  current = new Date().toLocaleDateString('sv-SE').slice(0, 7);
  period = signal(this.current);
  preview = signal<LateFeePreview | null>(null); loading = signal(false); saving = signal(false); error = signal('');

  ngOnInit() { this.load(); }
  setPeriod(v: string) { if (v) { this.period.set(v); this.load(); } }

  load() {
    this.loading.set(true); this.error.set(''); this.preview.set(null);
    this.api.preview(this.period()).subscribe({
      next: p => { this.preview.set(p); this.loading.set(false); },
      error: e => { this.loading.set(false); this.error.set(errorMessage(e)); },
    });
  }

  generate() {
    this.saving.set(true); this.error.set('');
    this.api.generate(this.period()).subscribe({
      next: r => { this.saving.set(false); this.toast.ok(`${r.created} recargos generados`); this.generated.emit(); },
      error: e => { this.saving.set(false); this.error.set(errorMessage(e)); },
    });
  }
}
