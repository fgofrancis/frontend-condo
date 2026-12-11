import { Component, OnInit, inject, signal } from '@angular/core';
import { errorMessage } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { MoneyPipe } from '../../shared/money.pipe';
import { PagerComponent } from '../../shared/pager.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import { METHODS } from '../payments/payments.api';
import { Statement } from '../statements/statements.api';
import { ApartmentCard, PortalApi, PortalFee, PortalPayment, PortalSummary } from './portal.api';

type Tab = 'fees' | 'payments' | 'statement';

@Component({
  selector: 'app-portal',
  standalone: true,
  imports: [MoneyPipe, PagerComponent, StatusBadgeComponent],
  template: `
    @if (loading()) { <div class="card" style="padding:20px"><div class="skeleton"></div></div> }
    @if (!loading() && summary(); as s) {
      <div class="page-head no-print">
        <div><h1>Hola, {{ firstName(s.ownerName) }}</h1><p>{{ s.tenantName }} · tu información al día, solo de consulta.</p></div>
      </div>

      <dl class="kpis no-print">
        <div class="kpi"><dt>Saldo adeudado</dt><dd [class.debt]="s.totalBalance > 0">{{ s.totalBalance | money }}</dd></div>
        @if (s.totalOverdue > 0) { <div class="kpi"><dt>De lo cual vencido</dt><dd class="debt">{{ s.totalOverdue | money }}</dd></div> }
        @if (s.totalCredit > 0) { <div class="kpi"><dt>Saldo a favor</dt><dd class="credit">{{ s.totalCredit | money }}</dd></div> }
      </dl>

      @if (!s.apartments.length) {
        <div class="card empty"><strong>No tienes apartamentos asociados</strong>Contacta a la administración del condominio.</div>
      } @else {
        <div class="portal-cards no-print">
          @for (a of s.apartments; track a.id) {
            <button type="button" class="card portal-card" [class.sel]="a.id === current()?.id" (click)="select(a)">
              <strong>{{ a.code }}</strong><span class="muted">{{ a.description }}</span>
              <span class="amt" [class.debt]="a.balance > 0">{{ a.balance | money }}</span>
              <span class="muted" style="font-size:.82rem">
                @if (a.overdue > 0) { {{ a.overdue | money }} vencido }
                @else if (a.nextDue) { próximo vencimiento {{ a.nextDue }} }
                @else { Al día }
                @if (a.creditBalance > 0) { · a favor {{ a.creditBalance | money }} }</span>
            </button>
          }
        </div>

        @if (current(); as a) {
          <div class="tabs no-print" role="tablist">
            <button role="tab" [class.active]="tab() === 'fees'" (click)="setTab('fees')">Cuotas</button>
            <button role="tab" [class.active]="tab() === 'payments'" (click)="setTab('payments')">Pagos</button>
            <button role="tab" [class.active]="tab() === 'statement'" (click)="setTab('statement')">Estado de cuenta</button>
          </div>

          @if (tabLoading()) { <div class="card" style="padding:20px"><div class="skeleton"></div></div> }

          @else if (tab() === 'fees') {
            <div class="card">
              @if (!fees().length) { <div class="empty"><strong>No hay cuotas</strong>Aún no se han generado cuotas para {{ a.code }}.</div> }
              @else {
                <div class="table-wrap"><table>
                  <thead><tr><th>Periodo</th><th>Concepto</th><th>Vence</th><th class="num">Monto</th><th class="num">Pagado</th><th class="num">Pendiente</th><th>Estado</th></tr></thead>
                  <tbody>@for (f of fees(); track f.id) {
                    <tr><td class="nowrap">{{ f.period }}</td>
                      <td>{{ f.concept }}@if (f.kind === 'LATE_FEE') { <span class="badge badge-bad">Recargo</span> }@if (f.kind === 'EXTRA') { <span class="badge badge-info">Extra</span> }</td>
                      <td class="nowrap">{{ f.dueDate }}</td><td class="num">{{ f.amount | money }}</td><td class="num">{{ f.paidAmount | money }}</td>
                      <td class="num" [class.debt]="f.overdue">{{ f.remaining | money }}</td>
                      <td>@if (f.overdue) { <app-badge status="OVERDUE" /> } @else { <app-badge [status]="f.status" /> }</td></tr>
                  }</tbody></table></div>
                <app-pager [page]="page()" [totalPages]="totalPages()" (go)="loadTab($event)" />
              }
            </div>
          }

          @else if (tab() === 'payments') {
            <div class="card">
              @if (!payments().length) { <div class="empty"><strong>Aún no hay pagos</strong>Cuando se registre un pago aparecerá aquí con su recibo.</div> }
              @else {
                <div class="table-wrap"><table>
                  <thead><tr><th>Recibo</th><th>Fecha</th><th>Método</th><th>Aplicado a</th><th class="num">Monto</th><th>Estado</th></tr></thead>
                  <tbody>@for (p of payments(); track p.id) {
                    <tr [class.voided]="p.status === 'CANCELLED'">
                      <td class="nowrap"><strong>{{ p.receipt }}</strong></td><td class="nowrap">{{ p.paymentDate }}</td>
                      <td>{{ methods[p.method] }}<div class="muted">{{ p.reference }}</div></td>
                      <td class="muted">@for (al of p.allocations; track $index) { <div>{{ al.concept }} {{ al.period }}: {{ al.amount | money }}</div> }
                        @if (p.creditAmount > 0 && p.status === 'ACTIVE') { <div>Adelanto: {{ p.creditAmount | money }}</div> }</td>
                      <td class="num"><span class="strike">{{ p.amount | money }}</span></td>
                      <td><app-badge [status]="p.status" /></td></tr>
                  }</tbody></table></div>
                <app-pager [page]="page()" [totalPages]="totalPages()" (go)="loadTab($event)" />
              }
            </div>
          }

          @else { @if (statement(); as st) {
            <div class="actions no-print" style="margin-bottom:12px">
              <div class="field"><label for="f">Desde</label><input id="f" type="date" (change)="from = $any($event.target).value; loadTab(0)"></div>
              <div class="field"><label for="t">Hasta</label><input id="t" type="date" (change)="to = $any($event.target).value; loadTab(0)"></div>
              <button class="btn btn-ghost" style="align-self:end" (click)="print()">Imprimir o guardar PDF</button>
            </div>
            <article class="card statement">
              <header class="st-head">
                <div><h2 style="font-size:1.3rem">{{ s.tenantName }}</h2><div class="muted">Estado de cuenta al {{ st.generatedAt.slice(0, 10) }}</div></div>
                <dl><dt>Apartamento</dt><dd><strong>{{ st.apartment.code }}</strong> {{ st.apartment.description }}</dd>
                  <dt>Propietario</dt><dd>{{ st.owner.fullName }}</dd><dt>Cuota mensual</dt><dd>{{ st.apartment.feeAmount | money }}</dd></dl>
              </header>
              <div class="st-totals">
                <div><small>Saldo anterior</small><strong>{{ st.openingBalance | money }}</strong></div>
                <div><small>Cargos</small><strong>{{ st.totalDebits | money }}</strong></div>
                <div><small>Pagos</small><strong class="credit">{{ st.totalCredits | money }}</strong></div>
                <div class="due"><small>Saldo adeudado</small><strong [class.debt]="st.apartment.currentBalance > 0">{{ st.apartment.currentBalance | money }}</strong></div>
                @if (st.apartment.creditBalance > 0) { <div><small>Saldo a favor</small><strong class="credit">{{ st.apartment.creditBalance | money }}</strong></div> }
              </div>
              @if (!st.movements.length) { <div class="empty">No hay movimientos en este rango.</div> }
              @else {
                <div class="table-wrap"><table class="ledger">
                  <thead><tr><th>Fecha</th><th>Detalle</th><th class="num">Cargo</th><th class="num">Pago</th><th class="num">Saldo (negativo = a favor)</th></tr></thead>
                  <tbody>@for (m of st.movements; track $index) {
                    <tr [class.voided]="m.type === 'PAYMENT_VOID'"><td class="nowrap">{{ m.date }}</td>
                      <td>{{ m.description }}@if (m.type === 'LATE_FEE') { <span class="badge badge-bad">Recargo</span> }@if (m.type === 'EXTRA') { <span class="badge badge-info">Extra</span> }</td>
                      <td class="num">{{ m.debit ? (m.debit | money) : '' }}</td><td class="num credit">{{ m.credit ? (m.credit | money) : '' }}</td>
                      <td class="num" [class.credit]="m.balance < 0"><strong>{{ m.balance | money }}</strong></td></tr>
                  }</tbody></table></div>
              }
            </article>
          }}
        }
      }
    }`,
})
export class PortalComponent implements OnInit {
  private api = inject(PortalApi);
  private toast = inject(ToastService);
  methods = METHODS;
  summary = signal<PortalSummary | null>(null); current = signal<ApartmentCard | null>(null);
  tab = signal<Tab>('fees'); loading = signal(true); tabLoading = signal(false);
  fees = signal<PortalFee[]>([]); payments = signal<PortalPayment[]>([]); statement = signal<Statement | null>(null);
  page = signal(0); totalPages = signal(0);
  from = ''; to = '';

  ngOnInit() {
    this.api.summary().subscribe({
      next: s => { this.summary.set(s); this.loading.set(false); if (s.apartments.length) this.select(s.apartments[0]); },
      error: e => { this.loading.set(false); this.toast.error(errorMessage(e)); },
    });
  }

  firstName(n: string) { return n.split(' ')[0]; }
  print() { window.print(); }
  select(a: ApartmentCard) { this.current.set(a); this.from = ''; this.to = ''; this.loadTab(0); }
  setTab(t: Tab) { this.tab.set(t); this.loadTab(0); }

  loadTab(page: number) {
    const a = this.current(); if (!a) return;
    this.tabLoading.set(true);
    const fail = (e: unknown) => { this.tabLoading.set(false); this.toast.error(errorMessage(e)); };
    switch (this.tab()) {
      case 'fees': this.api.fees(a.id, page).subscribe({ next: r => { this.fees.set(r.content); this.page.set(r.page.number); this.totalPages.set(r.page.totalPages); this.tabLoading.set(false); }, error: fail }); break;
      case 'payments': this.api.payments(a.id, page).subscribe({ next: r => { this.payments.set(r.content); this.page.set(r.page.number); this.totalPages.set(r.page.totalPages); this.tabLoading.set(false); }, error: fail }); break;
      case 'statement': this.api.statement(a.id, this.from, this.to).subscribe({ next: s => { this.statement.set(s); this.tabLoading.set(false); }, error: fail }); break;
    }
  }
}
