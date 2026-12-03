import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Tier } from '../models/tier.model';

@Injectable({ providedIn: 'root' })
export class TierService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/tiers`;

  getAll(): Observable<Tier[]> {
    return this.http.get<Tier[]>(this.baseUrl);
  }
}
