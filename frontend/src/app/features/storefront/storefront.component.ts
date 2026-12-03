import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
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
  totalCount: number;
}

export interface CategoryCard {
  name: string;
  nameAr: string | null;
  imageUrl: string | null;
  itemCount: number;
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
  private readonly elementRef = inject(ElementRef<HTMLElement>);
  protected readonly authService = inject(AuthService);
  protected readonly settingsService = inject(SettingsService);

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
  readonly selectedCategory = signal<string | null>(null);

  private readonly categoryDisplayOrder = signal<Category[]>([]);
  private readonly subCategories = signal<SubCategory[]>([]);

  readonly categories = computed(() => deriveActiveCategoryNames(this.categoryDisplayOrder(), this.menuItems()));

  readonly categoryTotalCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const item of this.menuItems()) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    return counts;
  });

  private readonly categoryByName = computed(
    () => new Map(this.categoryDisplayOrder().map((c) => [c.name, c]))
  );

  protected localizableCategory(name: string): LocalizableName {
    return this.categoryByName().get(name) ?? { name };
  }

  readonly categoryCards = computed<CategoryCard[]>(() => {
    const byName = this.categoryByName();
    const counts = this.categoryTotalCounts();
    return this.categories().map((name) => ({
      name,
      nameAr: byName.get(name)?.nameAr ?? null,
      imageUrl: cleanUrl(byName.get(name)?.imageUrl),
      itemCount: counts.get(name) ?? 0
    }));
  });

  readonly firstImageCardIndex = computed(() => this.categoryCards().findIndex((c) => c.imageUrl != null));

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

      // Keep unfiltered buckets so hero banner selection stays stable during search.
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
        hasNamedSubCategories,
        totalCount: matches.length
      });
    }

    return result;
  });

  readonly selectedSection = computed<CategorySection | null>(() => {
    const category = this.selectedCategory();
    if (!category) {
      return null;
    }
    return this.menuSections().find((s) => s.category === category) ?? null;
  });

  readonly selectedCategoryLabel = computed(() => {
    const category = this.selectedCategory();
    if (!category) {
      return '';
    }
    const row = this.categoryByName().get(category);
    if (this.languageService.isArabic() && row?.nameAr?.trim()) {
      return row.nameAr.trim();
    }
    return category;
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
      const category = params.get('category');
      if (category) {
        this.selectCategory(category);
      }

      if (params.get('tab') === 'menu') {
        this.backToCategories();
      }
    });
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.menuView.set('items');
    this.searchTerm.set('');
    this.scrollToCategoryTop();
  }

  private scrollToCategoryTop(): void {
    setTimeout(() => {
      const root = this.elementRef.nativeElement;
      const contentTop = root.querySelector('.menu-content') as HTMLElement | null;
      const stickyPanel = root.querySelector('.menu-sticky-panel') as HTMLElement | null;
      if (!contentTop || !stickyPanel) {
        return;
      }

      const rail = root.querySelector('.category-rail') as HTMLElement | null;
      const railStackedAboveContent = window.innerWidth < 900;
      const railHeight = railStackedAboveContent ? (rail?.getBoundingClientRect().height ?? 0) : 0;

      const stickyOffset = stickyPanel.getBoundingClientRect().height + railHeight;
      const targetTop = contentTop.getBoundingClientRect().top + window.scrollY - stickyOffset;

      window.scrollTo({ top: Math.max(targetTop, 0), behavior: 'smooth' });
    });
  }

  backToCategories(): void {
    this.menuView.set('categories');
    this.selectedCategory.set(null);
    this.searchTerm.set('');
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

  itemCountLabel(count: number): string {
    if (this.languageService.isArabic()) {
      if (count === 1) return 'صنف واحد';
      if (count === 2) return 'صنفان';
      return count <= 10 ? `${count} أصناف` : `${count} صنف`;
    }
    return `${count} item${count === 1 ? '' : 's'}`;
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

  isCategoryImageLoaded(name: string): boolean {
    return this.loadedCategoryImages().has(name);
  }

  onCategoryImageLoad(name: string): void {
    this.loadedCategoryImages.update((current) => new Set(current).add(name));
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
