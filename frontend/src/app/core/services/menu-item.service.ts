import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MenuItem, MenuItemFilter } from '../models/menu-item.model';

const AVAILABLE_ITEMS_TTL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class MenuItemService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/menuitems`;

  private availableItems$: Observable<MenuItem[]> | null = null;
  private availableItemsFetchedAt = 0;

  getAvailable(): Observable<MenuItem[]> {
    const isFresh =
      this.availableItems$ !== null && Date.now() - this.availableItemsFetchedAt < AVAILABLE_ITEMS_TTL_MS;

    if (!isFresh) {
      this.availableItemsFetchedAt = Date.now();
      this.availableItems$ = this.getAll({ isAvailable: true }).pipe(
        tap({ error: () => this.invalidateAvailable() }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.availableItems$!;
  }

  invalidateAvailable(): void {
    this.availableItems$ = null;
    this.availableItemsFetchedAt = 0;
  }

  getAll(filter?: MenuItemFilter): Observable<MenuItem[]> {
    let params = new HttpParams().set('channel', 'menu');
    if (filter?.searchQuery) params = params.set('searchQuery', filter.searchQuery);
    if (filter?.categoryId !== undefined) params = params.set('categoryId', filter.categoryId);
    if (filter?.isAvailable !== undefined) params = params.set('isAvailable', filter.isAvailable);
    if (filter?.hasAddons !== undefined) params = params.set('hasAddons', filter.hasAddons);
    return this.http.get<MenuItem[]>(this.baseUrl, { params });
  }
}
