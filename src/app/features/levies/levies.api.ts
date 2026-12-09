import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Page } from '../../core/models';

export type Distribution = 'FIXED_PER_APARTMENT' | 'EQUAL_SPLIT' | 'PROPORTIONAL_TO_FEE';
export const DISTRIBUTIONS: Record<Distribution, { label: string; help: string; amountLabel: string }> = {
  FIXED_PER_APARTMENT: { label: 'Monto fijo por apartamento', help: 'Cada apartamento paga el mismo monto.', amountLabel: 'Monto por apartamento (RD$)' },
  EQUAL_SPLIT: { label: 'Total en partes iguales', help: 'Se divide el total entre los apartamentos, por igual.', amountLabel: 'Total a repartir (RD$)' },
  PROPORTIONAL_TO_FEE: { label: 'Total proporcional a la cuota mensual', help: 'Quien paga más cuota mensual aporta una parte mayor.', amountLabel: 'Total a repartir (RD$)' },
};

export interface LevyInput {
  name: string; description: string; approvalReference: string; distribution: Distribution; amount: number;
  installments: number; firstDueDate: string; applyLateFee: boolean; apartmentIds: string[] | null;
}
export interface LevySummary {
  id: string; name: string; description?: string; approvalReference?: string; distribution: Distribution; amount: number;
  installments: number; firstDueDate: string; applyLateFee: boolean; apartmentsCount: number; totalAmount: number;
  billed: number; collected: number; pending: number; status: 'ACTIVE' | 'CANCELLED';
  createdAt: string; createdBy?: string; cancelledAt?: string; cancelledBy?: string; cancelReason?: string;
}
export interface LevyRow { apartmentId: string; apartmentCode: string; ownerName: string; assigned: number; paid: number; pending: number; }
export interface LevyDetail { summary: LevySummary; rows: LevyRow[]; }
export interface PreviewRow { apartmentId: string; apartmentCode: string; ownerName: string; share: number; firstInstallment: number; }
export interface LevyPreview {
  apartments: number; installments: number; total: number; firstDue: string; lastDue: string; minShare: number; maxShare: number;
  truncated: boolean; rows: PreviewRow[];
}

@Injectable({ providedIn: 'root' })
export class LeviesApi {
  private http = inject(HttpClient);
  list(page = 0, size = 20) { return this.http.get<Page<LevySummary>>('/api/levies', { params: new HttpParams().set('page', page).set('size', size) }); }
  get(id: string) { return this.http.get<LevyDetail>(`/api/levies/${id}`); }
  preview(b: LevyInput) { return this.http.post<LevyPreview>('/api/levies/preview', b); }
  create(b: LevyInput) { return this.http.post<LevyDetail>('/api/levies', b); }
  cancel(id: string, reason: string) { return this.http.post<LevyDetail>(`/api/levies/${id}/cancel`, { reason }); }
}
