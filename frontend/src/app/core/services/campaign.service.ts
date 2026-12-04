import { HttpClient } from '@angular/common/http';
import { Injectable, effect, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CustomerCampaignProgress, PunchUpdatedEvent } from '../models/campaign.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class CampaignService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly baseUrl = `${environment.apiUrl}/campaigns`;

  private readonly _myProgress = signal<CustomerCampaignProgress[]>([]);
  readonly myProgress = this._myProgress.asReadonly();
  private lastToken: string | null = null;

  constructor() {
    effect(() => {
      const token = this.authService.token();
      if (!token || token !== this.lastToken) {
        this._myProgress.set([]);
      }
      this.lastToken = token;
    });
  }

  getMyProgress(): Observable<CustomerCampaignProgress[]> {
    return this.http
      .get<CustomerCampaignProgress[]>(`${this.baseUrl}/my-progress`)
      .pipe(tap((progress) => this._myProgress.set(progress)));
  }

  applyPunchUpdate(event: PunchUpdatedEvent): void {
    this._myProgress.update((current) => {
      const index = current.findIndex((c) => c.campaignId === event.campaignId);
      if (index === -1) {
        return current;
      }

      const updated = [...current];
      updated[index] = {
        ...updated[index],
        currentPunches: event.currentPunches,
        rewardsEarned: event.rewardsEarned
      };
      return updated;
    });
  }
}
