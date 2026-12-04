import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Inject, Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { RestaurantSettings } from '../models/restaurant-settings.model';

const DEFAULT_TAB_TITLE = 'Otantik Menu';

const FAVICON_MIME_TYPES_BY_EXTENSION: Record<string, string> = {
  ico: 'image/x-icon',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml'
};

const DEFAULT_SETTINGS: RestaurantSettings = {
  restaurantName: 'Otantik Menu',
  logoUrl: null,
  primaryColor: '#d9383a',
  accentColor: '#e6b85c',
  headerColor: '#FAF6F0',
  bodyColor: '#FAF6F0',
  iconColor: '#c84b3e',
  backgroundImageUrl: null,
  centerLogoUrl: null,
  faviconUrl: null,
  tabTitle: null
};

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/settings`;
  private readonly titleService = inject(Title);

  constructor(@Inject(DOCUMENT) private readonly document: Document) {}

  private readonly _settings = signal<RestaurantSettings>(DEFAULT_SETTINGS);
  readonly settings = this._settings.asReadonly();

  load(): Observable<RestaurantSettings> {
    return this.http.get<RestaurantSettings>(this.baseUrl).pipe(
      tap((settings) => {
        this._settings.set(settings);
        this.applyTheme(settings);
      })
    );
  }

  private applyTheme(settings: RestaurantSettings): void {
    const root = this.document.documentElement;
    root.style.setProperty('--app-primary-color', settings.primaryColor);
    root.style.setProperty('--app-accent-color', settings.accentColor);
    root.style.setProperty('--app-header-color', settings.headerColor);
    root.style.setProperty('--app-body-color', settings.bodyColor);
    root.style.setProperty('--app-icon-color', settings.iconColor);
    root.style.setProperty(
      '--app-body-image',
      settings.backgroundImageUrl ? `url('${settings.backgroundImageUrl}')` : 'none'
    );

    this.titleService.setTitle(DEFAULT_TAB_TITLE);
    this.updateThemeColor(settings.headerColor || '#FAF6F0');
    this.updateFavicon(settings.faviconUrl ?? null);
  }

  private updateThemeColor(color: string): void {
    let themeMeta = this.document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeMeta) {
      themeMeta = this.document.createElement('meta');
      themeMeta.name = 'theme-color';
      this.document.head.appendChild(themeMeta);
    }
    themeMeta.content = color;
  }

  private updateFavicon(faviconUrl: string | null): void {
    if (!faviconUrl) {
      return;
    }

    let iconLink = this.document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = this.document.createElement('link');
      iconLink.rel = 'icon';
      this.document.head.appendChild(iconLink);
    }

    const extension = faviconUrl.split('.').pop()?.toLowerCase().split('?')[0] ?? '';
    iconLink.type = FAVICON_MIME_TYPES_BY_EXTENSION[extension] ?? 'image/x-icon';
    iconLink.href = faviconUrl;
  }
}
