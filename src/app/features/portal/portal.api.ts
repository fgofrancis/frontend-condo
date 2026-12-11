import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Page } from '../../core/models';
import { Statement } from '../statements/statements.api';
import { Method } from '../payments/payments.api';
import { FeeKind, FeeStatus } from '../fees/fees.api';

export interface ApartmentCard {
  id: string; code: string; description?: string; feeAmount: number; balance: number; creditBalance: number;
  overdue: number; nextDue?: string; nextDueAmount: number;
}
export interface PortalSummary { ownerName: string; tenantName: string; totalBalance: number; totalCredit: number; totalOverdue: number; apartments: ApartmentCard[]; }
export interface PortalFee { id: string; period: string; concept: string; kind: FeeKind; amount: number; paidAmount: number; remaining: number; dueDate: string; status: FeeStatus; overdue: boolean; }
export interface PortalAllocation { period: string; concept: string; amount: number; }
export interface PortalPayment {
  id: string; receipt: string; paymentDate: string; method: Method; reference?: string; amount: number;
  status: 'ACTIVE' | 'CANCELLED'; creditAmount: number; allocations: PortalAllocation[];
}

@Injectable({ providedIn: 'root' })
export class PortalApi {
  private http = inject(HttpClient);
  summary() { return this.http.get<PortalSummary>('/api/portal/summary'); }
  fees(id: string, page = 0) { return this.http.get<Page<PortalFee>>(`/api/portal/apartments/${id}/fees`, { params: new HttpParams().set('page', page).set('size', 20) }); }
  payments(id: string, page = 0) { return this.http.get<Page<PortalPayment>>(`/api/portal/apartments/${id}/payments`, { params: new HttpParams().set('page', page).set('size', 20) }); }
  statement(id: string, from?: string, to?: string) {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<Statement>(`/api/portal/apartments/${id}/statement`, { params });
  }
}
