import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoyaltyMe, PointsUpdatedEvent } from '../models/loyalty.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class LoyaltyService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/loyalty`;

  private readonly _me = signal<LoyaltyMe | null>(null);
  readonly me = this._me.asReadonly();
  private lastToken: string | null = null;

  constructor() {
    effect(() => {
      const token = this.authService.token();
      if (!token || token !== this.lastToken) {
        this._me.set(null);
      }
      this.lastToken = token;
    });
  }

  getMe(): Observable<LoyaltyMe> {
    return this.http.get<LoyaltyMe>(`${this.baseUrl}/me`).pipe(tap((me) => this._me.set(me)));
  }

  applyPointsUpdate(event: PointsUpdatedEvent): void {
    this._me.update((current) =>
      current
        ? {
            ...current,
            currentPoints: event.currentPoints,
            totalLifetimePoints: event.totalLifetimePoints,
            membershipTier: event.membershipTier,
            pointsMonetaryValue: event.pointsMonetaryValue
          }
        : current
    );
  }

  getAppleWalletPassBlob(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/wallet/apple/pass`, { responseType: 'blob' });
  }

  getGoogleWalletSaveLink(): Observable<{ saveUrl: string }> {
    return this.http.get<{ saveUrl: string }>(`${this.baseUrl}/wallet/google/save-link`);
  }
}
