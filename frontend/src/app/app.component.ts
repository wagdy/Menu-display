import { ApplicationRef, Component, NgZone, ViewChild, inject, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { concat, filter, first, interval } from 'rxjs';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBar } from '@angular/material/snack-bar';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { AuthService } from './core/services/auth.service';
import { SettingsService } from './core/services/settings.service';
import { LanguageService } from './core/services/language.service';
import { CategoryService } from './core/services/category.service';
import { LoyaltyService } from './core/services/loyalty.service';
import { LoyaltyRealtimeService } from './core/services/loyalty-realtime.service';
import { LocalNamePipe } from './shared/pipes/local-name.pipe';
import { UiLabelPipe, uiLabel } from './shared/pipes/ui-label.pipe';
import { iconForCategory } from './shared/utils/category-icon.util';
import { DisplayEntry } from './shared/utils/display-entries.util';
import { LoyaltyDrawerComponent } from './features/storefront/loyalty-drawer/loyalty-drawer.component';

const UPDATE_NOTICE_MS = 2500;
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
    LoyaltyDrawerComponent,
    LocalNamePipe,
    UiLabelPipe
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss', './app-drawer.scss', './app-loyalty-shell.scss']
})
export class AppComponent {
  protected readonly authService = inject(AuthService);
  protected readonly settingsService = inject(SettingsService);
  protected readonly languageService = inject(LanguageService);
  protected readonly loyaltyService = inject(LoyaltyService);
  private readonly categoryService = inject(CategoryService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly swUpdate = inject(SwUpdate);
  private readonly zone = inject(NgZone);
  private readonly appRef = inject(ApplicationRef);
  private readonly snackBar = inject(MatSnackBar);

  // Eagerly instantiate the root SignalR singleton so live points/punch updates arrive
  // while signed in.
  private readonly loyaltyRealtimeService = inject(LoyaltyRealtimeService);

  readonly displayEntries = this.categoryService.activeDisplayEntries;
  readonly categoryDrawerAnimate = signal(false);

  private readonly activeGroupId = signal<number | null>(null);
  private readonly activeCategoryName = signal<string | null>(null);

  readonly loyaltyOpen = signal(false);
  protected readonly loyaltySheetHandle = { close: () => this.closeLoyaltySheet() };
  @ViewChild('loyaltyDrawerContent') private loyaltyDrawerContentRef?: LoyaltyDrawerComponent;
  private loyaltySheetResetTimer: ReturnType<typeof setTimeout> | null = null;
  private updateInProgress = false;

  constructor() {
    this.categoryService.loadActiveCategoryNames();

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const groupParam = params.get('group');
      const parsedGroup = groupParam ? Number(groupParam) : null;
      this.activeGroupId.set(parsedGroup !== null && !Number.isNaN(parsedGroup) ? parsedGroup : null);
      this.activeCategoryName.set(params.get('category'));
    });

    this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe((event) => {
      const url = (event as NavigationEnd).urlAfterRedirects;
      if (url.includes('tab=rewards')) {
        this.openLoyaltySheet();
      }
    });

    this.watchForUpdates();
  }

  private watchForUpdates(): void {
    if (!this.swUpdate.isEnabled) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(filter((event): event is VersionReadyEvent => event.type === 'VERSION_READY'))
      .subscribe(() => this.forceReload(true));

    this.swUpdate.unrecoverable.subscribe(() => this.forceReload(false));

    const appIsStable$ = this.appRef.isStable.pipe(first((isStable) => isStable));
    concat(appIsStable$, interval(UPDATE_CHECK_INTERVAL_MS)).subscribe(() => {
      this.swUpdate.checkForUpdate().catch(() => undefined);
    });

    if (typeof document !== 'undefined') {
      this.zone.runOutsideAngular(() =>
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            this.swUpdate.checkForUpdate().catch(() => undefined);
          }
        })
      );
    }
  }

  private forceReload(activateFirst: boolean): void {
    if (this.updateInProgress) {
      return;
    }
    this.updateInProgress = true;

    this.snackBar.open(uiLabel('updatingApp', this.languageService.language()), undefined, {
      duration: 0,
      verticalPosition: 'top'
    });

    setTimeout(() => {
      if (!activateFirst) {
        document.location.reload();
        return;
      }

      this.swUpdate
        .activateUpdate()
        .catch(() => undefined)
        .then(() => document.location.reload());
    }, UPDATE_NOTICE_MS);
  }

  isEntryActive(entry: DisplayEntry): boolean {
    const groupId = this.activeGroupId();
    const catLower = this.activeCategoryName()?.trim().toLowerCase() ?? null;

    if (entry.kind === 'group') {
      if (groupId !== null && groupId === entry.groupId) {
        return true;
      }
      if (catLower) {
        return (
          entry.name.trim().toLowerCase() === catLower ||
          entry.children.some((c) => c.name.trim().toLowerCase() === catLower)
        );
      }
      return false;
    }

    return groupId === null && catLower !== null && entry.name.trim().toLowerCase() === catLower;
  }

  selectEntry(entry: DisplayEntry, drawer: { close: () => void }): void {
    drawer.close();
    if (entry.kind === 'group') {
      this.router.navigate(['/'], { queryParams: { group: entry.groupId } });
    } else {
      this.router.navigate(['/'], { queryParams: { category: entry.name } });
    }
  }

  goHome(drawer?: { close: () => void }): void {
    drawer?.close();
    this.router.navigate(['/']);
  }

  openLoyaltySheet(drawer?: { close: () => void }): void {
    drawer?.close();
    this.loyaltyOpen.set(true);
  }

  protected closeLoyaltySheet(): void {
    this.loyaltyOpen.set(false);
    if (this.loyaltySheetResetTimer !== null) {
      clearTimeout(this.loyaltySheetResetTimer);
    }
    this.loyaltySheetResetTimer = setTimeout(() => this.loyaltyDrawerContentRef?.resetOnClose(), 320);
  }

  protected iconFor(category: string): string {
    return iconForCategory(category);
  }
}
