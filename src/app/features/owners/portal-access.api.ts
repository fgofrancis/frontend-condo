import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export type AccessStatus = 'INVITED' | 'ACTIVE' | 'REVOKED';
export interface AccessRow { ownerId: string; email: string; status: AccessStatus; }
export interface Invite { token: string; expiresAt: string; email: string; }

@Injectable({ providedIn: 'root' })
export class PortalAccessApi {
  private http = inject(HttpClient);
  list() { return this.http.get<AccessRow[]>('/api/portal-access'); }
  invite(ownerId: string) { return this.http.post<Invite>(`/api/portal-access/owners/${ownerId}/invite`, {}); }
  revoke(ownerId: string) { return this.http.post<void>(`/api/portal-access/owners/${ownerId}/revoke`, {}); }
}
