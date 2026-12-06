import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type LateFeeType = 'PERCENT' | 'FIXED';
export interface LateFeePolicy { enabled: boolean; type: LateFeeType; value: number; graceDays: number; capPercent: number | null; }
export interface LateCharge {
  sourceFeeId: string; apartmentId: string; apartmentCode: string; ownerName: string; sourceConcept: string;
  sourcePeriod: string; sourceDue: string; base: number; amount: number;
}
export interface LateFeePreview { period: string; asOf: string; count: number; apartments: number; total: number; truncated: boolean; items: LateCharge[]; }
export interface LateFeeResult { period: string; created: number; apartments: number; total: number; }

@Injectable({ providedIn: 'root' })
export class LateFeesApi {
  private http = inject(HttpClient);
  policy() { return this.http.get<LateFeePolicy>('/api/late-fees/policy'); }
  savePolicy(p: LateFeePolicy) { return this.http.put<LateFeePolicy>('/api/late-fees/policy', p); }
  preview(period: string) { return this.http.get<LateFeePreview>('/api/late-fees/preview', { params: new HttpParams().set('period', period) }); }
  generate(period: string) { return this.http.post<LateFeeResult>('/api/late-fees/generate', { period }); }
}
