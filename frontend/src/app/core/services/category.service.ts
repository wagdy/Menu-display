import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { forkJoin, Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Category } from '../models/category.model';
import { MenuItemService } from './menu-item.service';
import { deriveActiveCategoryNames } from '../../shared/utils/active-categories.util';
import { DisplayEntry, deriveDisplayEntries } from '../../shared/utils/display-entries.util';

const CATEGORIES_TTL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly menuItemService = inject(MenuItemService);
  private readonly baseUrl = `${environment.apiUrl}/categories`;

  private readonly _activeCategories = signal<Category[]>([]);
  readonly activeCategories = this._activeCategories.asReadonly();

  private readonly _activeDisplayEntries = signal<DisplayEntry[]>([]);
  readonly activeDisplayEntries = this._activeDisplayEntries.asReadonly();

  private activeCategoryNamesRequested = false;

  private allCategories$: Observable<Category[]> | null = null;
  private allCategoriesFetchedAt = 0;

  getAll(): Observable<Category[]> {
    return this.http.get<Category[]>(this.baseUrl, { params: { channel: 'menu' } });
  }

  getAllShared(): Observable<Category[]> {
    const isFresh = this.allCategories$ !== null && Date.now() - this.allCategoriesFetchedAt < CATEGORIES_TTL_MS;

    if (!isFresh) {
      this.allCategoriesFetchedAt = Date.now();
      this.allCategories$ = this.getAll().pipe(
        tap({ error: () => this.invalidateShared() }),
        shareReplay({ bufferSize: 1, refCount: false })
      );
    }

    return this.allCategories$!;
  }

  private invalidateShared(): void {
    this.allCategories$ = null;
    this.allCategoriesFetchedAt = 0;
    this.menuItemService.invalidateAvailable();
  }

  loadActiveCategoryNames(): void {
    if (this.activeCategoryNamesRequested) {
      return;
    }
    this.activeCategoryNamesRequested = true;

    forkJoin([this.getAllShared(), this.menuItemService.getAvailable()]).subscribe({
      next: ([categories, menuItems]) => {
        const ordered = [...categories].sort((a, b) => a.displayOrder - b.displayOrder);
        const activeNames = new Set(deriveActiveCategoryNames(ordered, menuItems));
        this._activeCategories.set(ordered.filter((c) => activeNames.has(c.name)));
        this._activeDisplayEntries.set(deriveDisplayEntries(ordered, menuItems));
      },
      error: () => {
        this.activeCategoryNamesRequested = false;
      }
    });
  }
}
