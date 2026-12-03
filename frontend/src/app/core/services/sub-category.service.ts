import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SubCategory } from '../models/sub-category.model';

@Injectable({ providedIn: 'root' })
export class SubCategoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/subcategories`;

  getAll(): Observable<SubCategory[]> {
    return this.http.get<SubCategory[]>(this.baseUrl, { params: { channel: 'menu' } });
  }
}
