import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MenuItemService } from '../../core/services/menu-item.service';
import { CategoryService } from '../../core/services/category.service';
import { SubCategoryService } from '../../core/services/sub-category.service';
import { AuthService } from '../../core/services/auth.service';
import { SettingsService } from '../../core/services/settings.service';
import { LanguageService } from '../../core/services/language.service';
import { MenuItem } from '../../core/models/menu-item.model';
import { Category } from '../../core/models/category.model';
import { SubCategory } from '../../core/models/sub-category.model';
import { MenuItemDetailsDialogComponent } from './menu-item-details-dialog/menu-item-details-dialog.component';
import { iconForCategory } from '../../shared/utils/category-icon.util';
import { LocalNamePipe, LocalizableName } from '../../shared/pipes/local-name.pipe';
import { PriceDisplayPipe } from '../../shared/pipes/price-display.pipe';
import { UiLabelPipe } from '../../shared/pipes/ui-label.pipe';
import { deriveActiveCategoryNames } from '../../shared/utils/active-categories.util';
import { DisplayEntry, GroupDisplayEntry, deriveDisplayEntries } from '../../shared/utils/display-entries.util';

export type MenuDrillView = 'categories' | 'items';

export interface EditorialSection {
  key: string;
  title: LocalizableName;
  heroImageUrl: string | null;
  items: MenuItem[];
  isSubCategory: boolean;
}

export interface CategorySection {
  category: string;
  sections: EditorialSection[];
  hasNamedSubCategories: boolean;
}

function cleanUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  return trimmed ? trimmed : null;
}

function firstValidImage(items: MenuItem[]): string | null {
  for (const item of items) {
    const url = cleanUrl(item.imageUrl);
    if (url) {
      return url;
    }
  }
  return null;
}

@Component({
  selector: 'app-storefront',
  standalone: true,
  imports: [
    CommonModule,
    NgOptimizedImage,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    LocalNamePipe,
    PriceDisplayPipe,
    UiLabelPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './storefront.component.html',
  styleUrls: [
    './storefront.component.scss',
    './storefront-category-grid.scss',
    './storefront-sticky-panel.scss',
    './storefront-headings.scss',
    './storefront-menu-card.scss'
  ]
})
export class StorefrontComponent {
  private readonly menuItemService = inject(MenuItemService);
  private readonly categoryService = inject(CategoryService);
  private readonly subCategoryService = inject(SubCategoryService);
  protected readonly languageService = inject(LanguageService);
  private readonly dialog = inject(MatDialog);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly authService = inject(AuthService);
  protected readonly settingsService = inject(SettingsService);

  private readonly categoryRailRef = viewChild<ElementRef<HTMLElement>>('categoryRail');
  private readonly groupFilterBarRef = viewChild<ElementRef<HTMLElement>>('groupFilterBar');

  protected readonly guestWelcome = computed(() => {
    const settings = this.settingsService.settings();
    const configured = settings.guestWelcomeMessage?.trim();
    if (configured) {
      return configured;
    }

    const name = settings.restaurantName?.trim();
    if (this.languageService.isArabic()) {
      return name ? `أهلاً بك في ${name}!` : 'أهلاً بك!';
    }
    return name ? `Welcome to ${name}!` : 'Welcome!';
  });

  readonly loading = signal(true);
  readonly loadError = signal(false);
  readonly menuItems = signal<MenuItem[]>([]);
  readonly searchTerm = signal('');

  readonly menuView = signal<MenuDrillView>('categories');
  readonly selectedEntryKey = signal<string | null>(null);
  // Null means "All / الكل" inside the active Group; otherwise filters to one child category.
  readonly selectedGroupChild = signal<string | null>(null);

  private readonly categoryDisplayOrder = signal<Category[]>([]);
  private readonly subCategories = signal<SubCategory[]>([]);

  readonly categories = computed(() => deriveActiveCategoryNames(this.categoryDisplayOrder(), this.menuItems()));

  readonly displayEntries = computed<DisplayEntry[]>(() =>
    deriveDisplayEntries(this.categoryDisplayOrder(), this.menuItems())
  );

  private readonly categoryByName = computed(
    () => new Map(this.categoryDisplayOrder().map((c) => [c.name, c]))
  );

  protected localizableCategory(name: string): LocalizableName {
    return this.categoryByName().get(name) ?? { name };
  }

  readonly firstImageCardIndex = computed(() => this.displayEntries().findIndex((e) => e.imageUrl != null));

  readonly menuSections = computed<CategorySection[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const byName = this.categoryByName();
    const subCategoriesByCategoryId = new Map<number, SubCategory[]>();
    for (const sc of this.subCategories()) {
      const bucket = subCategoriesByCategoryId.get(sc.categoryId);
      if (bucket) {
        bucket.push(sc);
      } else {
        subCategoriesByCategoryId.set(sc.categoryId, [sc]);
      }
    }

    const result: CategorySection[] = [];
    for (const category of this.categories()) {
      const allCategoryItems = this.menuItems().filter((item) => item.category === category);
      const matches = allCategoryItems.filter(
        (item) =>
          !term ||
          item.name.toLowerCase().includes(term) ||
          (item.nameAr?.toLowerCase().includes(term) ?? false) ||
          (item.description?.toLowerCase().includes(term) ?? false) ||
          (item.descriptionAr?.toLowerCase().includes(term) ?? false)
      );
      if (matches.length === 0) {
        continue;
      }

      const categoryRow = byName.get(category);
      const categoryImage = cleanUrl(categoryRow?.imageUrl);
      const categorySubList = (categoryRow != null ? subCategoriesByCategoryId.get(categoryRow.id) ?? [] : [])
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder);
      const validSubIds = new Set(categorySubList.map((sc) => sc.id));

      const allBySubId = new Map<number, MenuItem[]>();
      const allUngrouped: MenuItem[] = [];
      for (const item of allCategoryItems) {
        if (item.subCategoryId != null && validSubIds.has(item.subCategoryId)) {
          const bucket = allBySubId.get(item.subCategoryId);
          if (bucket) {
            bucket.push(item);
          } else {
            allBySubId.set(item.subCategoryId, [item]);
          }
        } else {
          allUngrouped.push(item);
        }
      }

      const matchedBySubId = new Map<number, MenuItem[]>();
      const matchedUngrouped: MenuItem[] = [];
      for (const item of matches) {
        if (item.subCategoryId != null && validSubIds.has(item.subCategoryId)) {
          const bucket = matchedBySubId.get(item.subCategoryId);
          if (bucket) {
            bucket.push(item);
          } else {
            matchedBySubId.set(item.subCategoryId, [item]);
          }
        } else {
          matchedUngrouped.push(item);
        }
      }

      const editorialSections: EditorialSection[] = [];

      if (matchedUngrouped.length > 0) {
        editorialSections.push({
          key: `cat-${category}`,
          title: categoryRow ?? { name: category },
          heroImageUrl: categoryImage ?? firstValidImage(allUngrouped),
          items: matchedUngrouped,
          isSubCategory: false
        });
      }

      for (const subCategory of categorySubList) {
        const subMatches = matchedBySubId.get(subCategory.id) ?? [];
        if (subMatches.length === 0) {
          continue;
        }
        const subAllItems = allBySubId.get(subCategory.id) ?? subMatches;
        const heroImageUrl = cleanUrl(subCategory.imageUrl) ?? firstValidImage(subAllItems) ?? categoryImage;

        editorialSections.push({
          key: `sub-${subCategory.id}`,
          title: subCategory,
          heroImageUrl,
          items: subMatches,
          isSubCategory: true
        });
      }

      const hasNamedSubCategories = editorialSections.some((s) => s.isSubCategory);
      result.push({
        category,
        sections: editorialSections,
        hasNamedSubCategories
      });
    }

    return result;
  });

  private readonly menuSectionByCategory = computed(
    () => new Map(this.menuSections().map((s) => [s.category, s]))
  );

  // Resolves the active DisplayEntry (handling group IDs, exact/case-insensitive category
  // names, direct group names like ?category=drinks, and child categories inside a group).
  readonly selectedEntry = computed<DisplayEntry | null>(() => {
    const key = this.selectedEntryKey();
    if (!key) {
      return null;
    }

    const entries = this.displayEntries();
    const direct = entries.find((e) => e.key === key);
    if (direct) {
      return direct;
    }

    if (key.startsWith('cat:')) {
      const targetLower = key.slice(4).trim().toLowerCase();

      const catMatch = entries.find(
        (e) => e.kind === 'category' && e.name.trim().toLowerCase() === targetLower
      );
      if (catMatch) {
        return catMatch;
      }

      const groupByName = entries.find(
        (e): e is GroupDisplayEntry => e.kind === 'group' && e.name.trim().toLowerCase() === targetLower
      );
      if (groupByName) {
        return groupByName;
      }

      const ownerGroup = entries.find(
        (e): e is GroupDisplayEntry =>
          e.kind === 'group' && e.children.some((c) => c.name.trim().toLowerCase() === targetLower)
      );
      if (ownerGroup) {
        return ownerGroup;
      }
    }

    return null;
  });

  readonly selectedGroup = computed<GroupDisplayEntry | null>(() => {
    const entry = this.selectedEntry();
    return entry?.kind === 'group' ? entry : null;
  });

  // Active child filter inside a Group (honoring both explicit chip clicks and ?category= deep links).
  readonly activeGroupChildName = computed<string | null>(() => {
    const group = this.selectedGroup();
    if (!group) {
      return null;
    }

    const explicit = this.selectedGroupChild();
    if (explicit) {
      const explicitLower = explicit.trim().toLowerCase();
      const match = group.children.find((c) => c.name.trim().toLowerCase() === explicitLower);
      if (match) {
        return match.name;
      }
    }

    const key = this.selectedEntryKey();
    if (key?.startsWith('cat:')) {
      const targetLower = key.slice(4).trim().toLowerCase();
      const match = group.children.find((c) => c.name.trim().toLowerCase() === targetLower);
      if (match) {
        return match.name;
      }
    }

    return null;
  });

  // Standalone category section when viewing an ungrouped category.
  readonly selectedSection = computed<CategorySection | null>(() => {
    const entry = this.selectedEntry();
    if (!entry || entry.kind !== 'category') {
      return null;
    }
    return this.menuSectionByCategory().get(entry.name) ?? null;
  });

  // Visible child CategorySections inside the active Group (all children or the selected child).
  readonly groupChildSections = computed<CategorySection[]>(() => {
    const group = this.selectedGroup();
    if (!group) {
      return [];
    }

    const activeChild = this.activeGroupChildName();
    const byCategory = this.menuSectionByCategory();
    const targets = activeChild ? group.children.filter((c) => c.name === activeChild) : group.children;

    return targets
      .map((child) => byCategory.get(child.name))
      .filter((sec): sec is CategorySection => sec !== undefined);
  });

  // True when every visible child inside the group is a single flat card (no sub-categories),
  // allowing all child cards to share one responsive 2-column editorial grid on desktop.
  readonly groupUsesFlatCards = computed(
    () => this.groupChildSections().every((sec) => !sec.hasNamedSubCategories)
  );

  readonly flatGroupEditorialSections = computed<EditorialSection[]>(() =>
    this.groupChildSections().flatMap((sec) => sec.sections)
  );

  readonly activeSearchTargetLabel = computed(() => {
    const isArabic = this.languageService.isArabic();
    const group = this.selectedGroup();
    if (group) {
      const childName = this.activeGroupChildName();
      if (childName) {
        const child = group.children.find((c) => c.name === childName);
        return isArabic && child?.nameAr?.trim() ? child.nameAr.trim() : childName;
      }
      return isArabic && group.nameAr?.trim() ? group.nameAr.trim() : group.name;
    }

    const entry = this.selectedEntry();
    if (!entry) {
      return '';
    }
    return isArabic && entry.nameAr?.trim() ? entry.nameAr.trim() : entry.name;
  });

  constructor() {
    this.menuItemService.getAvailable().subscribe({
      next: (items) => {
        this.menuItems.set(items);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      }
    });

    this.categoryService.getAllShared().subscribe({
      next: (categories) => {
        this.categoryDisplayOrder.set([...categories].sort((a, b) => a.displayOrder - b.displayOrder));
      }
    });

    this.subCategoryService.getAll().subscribe({
      next: (subCategories) => this.subCategories.set(subCategories)
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const groupParam = params.get('group');
      const categoryParam = params.get('category');

      if (groupParam) {
        const groupId = Number(groupParam);
        if (!Number.isNaN(groupId)) {
          this.applyGroupState(groupId, categoryParam);
          return;
        }
      }

      if (categoryParam) {
        this.applyCategoryState(categoryParam);
        return;
      }

      this.applyCategoriesView();
    });

    effect((onCleanup) => {
      const rail = this.categoryRailRef()?.nativeElement;
      const activeEntry = this.selectedEntry();
      const entriesCount = this.displayEntries().length;
      const lang = this.languageService.language();

      if (!rail || !activeEntry || entriesCount === 0) {
        return;
      }
      void lang;

      const cancel = this.scheduleScrollPillIntoView(rail, 'data-category-id', activeEntry.key);
      onCleanup(cancel);
    });

    effect((onCleanup) => {
      const filterBar = this.groupFilterBarRef()?.nativeElement;
      const group = this.selectedGroup();
      const activeChild = this.activeGroupChildName();
      const lang = this.languageService.language();

      if (!filterBar || !group) {
        return;
      }
      void lang;

      const cancel = this.scheduleScrollPillIntoView(filterBar, 'data-child-category', activeChild ?? '');
      onCleanup(cancel);
    });
  }

  selectEntry(entry: DisplayEntry): void {
    if (entry.kind === 'group') {
      this.selectGroup(entry.groupId);
    } else {
      this.selectCategory(entry.name);
    }
  }

  selectGroup(groupId: number, childName: string | null = null): void {
    this.applyGroupState(groupId, childName);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { group: groupId, category: childName, tab: null },
      queryParamsHandling: 'merge'
    });
  }

  selectCategory(category: string): void {
    const targetLower = category.trim().toLowerCase();
    const ownerGroup = this.displayEntries().find(
      (e): e is GroupDisplayEntry =>
        e.kind === 'group' && e.children.some((c) => c.name.trim().toLowerCase() === targetLower)
    );
    if (ownerGroup) {
      const matchedChild = ownerGroup.children.find((c) => c.name.trim().toLowerCase() === targetLower);
      this.selectGroup(ownerGroup.groupId, matchedChild?.name ?? category);
      return;
    }

    this.applyCategoryState(category);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category, group: null, tab: null },
      queryParamsHandling: 'merge'
    });
  }

  selectGroupChild(childName: string | null): void {
    const group = this.selectedGroup();
    if (group) {
      this.selectedEntryKey.set(group.key);
      this.selectedGroupChild.set(childName);
      // Replace rather than push so pressing Back from a group returns straight to the
      // main categories list instead of stepping through every child filter tap.
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { group: group.groupId, category: childName, tab: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
      return;
    }
    this.selectedGroupChild.set(childName);
  }

  backToCategories(): void {
    this.applyCategoriesView();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { category: null, group: null, tab: null },
      queryParamsHandling: 'merge'
    });
  }

  private applyGroupState(groupId: number, childName: string | null): void {
    const nextKey = `group:${groupId}`;
    const changed =
      this.menuView() !== 'items' ||
      this.selectedEntryKey() !== nextKey ||
      this.selectedGroupChild() !== childName;

    this.selectedEntryKey.set(nextKey);
    this.selectedGroupChild.set(childName);
    this.menuView.set('items');

    if (changed) {
      this.searchTerm.set('');
      this.resetScrollToTop();
    }
  }

  private applyCategoryState(category: string): void {
    const targetLower = category.trim().toLowerCase();
    const ownerGroup = this.displayEntries().find(
      (e): e is GroupDisplayEntry =>
        e.kind === 'group' && e.children.some((c) => c.name.trim().toLowerCase() === targetLower)
    );
    if (ownerGroup) {
      const matchedChild = ownerGroup.children.find((c) => c.name.trim().toLowerCase() === targetLower);
      this.applyGroupState(ownerGroup.groupId, matchedChild?.name ?? category);
      return;
    }

    const nextKey = `cat:${category}`;
    const changed = this.menuView() !== 'items' || this.selectedEntryKey() !== nextKey;

    this.selectedEntryKey.set(nextKey);
    this.selectedGroupChild.set(null);
    this.menuView.set('items');

    if (changed) {
      this.searchTerm.set('');
      this.resetScrollToTop();
    }
  }

  private applyCategoriesView(): void {
    const changed = this.menuView() !== 'categories' || this.selectedEntryKey() !== null;
    this.menuView.set('categories');
    this.selectedEntryKey.set(null);
    this.selectedGroupChild.set(null);
    this.searchTerm.set('');

    if (changed) {
      this.resetScrollToTop();
    }
  }

  private resetScrollToTop(): void {
    const scrollNow = () => {
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }
      if (typeof document !== 'undefined') {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        const sidenavContent = document.querySelector<HTMLElement>('.mat-sidenav-content');
        if (sidenavContent) {
          sidenavContent.scrollTop = 0;
        }
      }
    };

    scrollNow();
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => setTimeout(scrollNow, 0));
    } else {
      setTimeout(scrollNow, 0);
    }
  }

  private scheduleScrollPillIntoView(
    container: HTMLElement,
    attrName: string,
    targetValue: string
  ): () => void {
    let rafId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const scrollNow = () => {
      if (cancelled) {
        return;
      }
      const pills = container.querySelectorAll<HTMLElement>(`[${attrName}]`);
      let activeEl: HTMLElement | null = null;
      for (let i = 0; i < pills.length; i++) {
        if (pills[i].getAttribute(attrName) === targetValue) {
          activeEl = pills[i];
          break;
        }
      }
      if (!activeEl) {
        return;
      }

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      activeEl.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest'
      });
    };

    if (typeof requestAnimationFrame !== 'undefined') {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        timerId = setTimeout(() => {
          timerId = null;
          scrollNow();
        }, 50);
      });
    } else {
      timerId = setTimeout(() => {
        timerId = null;
        scrollNow();
      }, 50);
    }

    return () => {
      cancelled = true;
      if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
        cancelAnimationFrame(rafId);
      }
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }

  iconFor(category: string): string {
    return iconForCategory(category);
  }

  isOutOfStock(item: MenuItem): boolean {
    return !item.isAvailable || (item.variants.length > 0 && item.variants.every((v) => !v.isAvailable));
  }

  descriptionFor(item: MenuItem): string | null {
    if (this.languageService.isArabic() && item.descriptionAr?.trim()) {
      return item.descriptionAr.trim();
    }
    return item.description?.trim() || null;
  }

  private readonly loadedBannerImages = signal<ReadonlySet<string>>(new Set());
  private readonly failedBannerImages = signal<ReadonlySet<string>>(new Set());

  isBannerImageLoaded(key: string): boolean {
    return this.loadedBannerImages().has(key);
  }

  onBannerImageLoad(key: string): void {
    this.loadedBannerImages.update((current) => new Set(current).add(key));
  }

  onBannerImageError(key: string): void {
    this.failedBannerImages.update((current) => new Set(current).add(key));
  }

  hasBannerImage(section: EditorialSection): boolean {
    return section.heroImageUrl !== null && !this.failedBannerImages().has(section.key);
  }

  private readonly loadedCategoryImages = signal<ReadonlySet<string>>(new Set());

  isCategoryImageLoaded(key: string): boolean {
    return this.loadedCategoryImages().has(key);
  }

  onCategoryImageLoad(key: string): void {
    this.loadedCategoryImages.update((current) => new Set(current).add(key));
  }

  openDetails(item: MenuItem): void {
    this.dialog.open(MenuItemDetailsDialogComponent, {
      width: '440px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      panelClass: 'addon-dialog-panel',
      autoFocus: false,
      data: { menuItem: item }
    });
  }
}
