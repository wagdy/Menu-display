import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, NgOptimizedImage } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatCardModule } from '@angular/material/card';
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

export type MenuViewMode = 'list' | 'grid';
export type MenuDrillView = 'categories' | 'items';

export interface SubCategorySection {
  subCategory: SubCategory;
  items: MenuItem[];
}

export interface CategorySection {
  category: string;
  ungroupedItems: MenuItem[];
  subSections: SubCategorySection[];
  totalCount: number;
}

export interface CategoryCard {
  name: string;
  nameAr: string | null;
  imageUrl: string | null;
  itemCount: number;
}

@Component({
  selector: 'app-storefront',
  standalone: true,
  imports: [
    CommonModule,
    NgOptimizedImage,
    MatDialogModule,
    MatCardModule,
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
  readonly viewMode = signal<MenuViewMode>('grid');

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
      imageUrl: byName.get(name)?.imageUrl ?? null,
      itemCount: counts.get(name) ?? 0
    }));
  });

  readonly firstImageCardIndex = computed(() => this.categoryCards().findIndex((c) => c.imageUrl != null));

  readonly menuSections = computed<CategorySection[]>(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const categoryIdByName = new Map(this.categoryDisplayOrder().map((c) => [c.name, c.id]));
    const subCategoriesByCategoryId = new Map<number, SubCategory[]>();
    for (const sc of this.subCategories()) {
      const bucket = subCategoriesByCategoryId.get(sc.categoryId);
      if (bucket) {
        bucket.push(sc);
      } else {
        subCategoriesByCategoryId.set(sc.categoryId, [sc]);
      }
    }

    const sections: CategorySection[] = [];
    for (const category of this.categories()) {
      const matches = this.menuItems().filter(
        (item) =>
          item.category === category &&
          (!term ||
            item.name.toLowerCase().includes(term) ||
            (item.nameAr?.toLowerCase().includes(term) ?? false) ||
            (item.description?.toLowerCase().includes(term) ?? false))
      );
      if (matches.length === 0) {
        continue;
      }

      const itemsBySubCategoryId = new Map<number, MenuItem[]>();
      const ungroupedItems: MenuItem[] = [];
      for (const item of matches) {
        if (item.subCategoryId == null) {
          ungroupedItems.push(item);
          continue;
        }
        const bucket = itemsBySubCategoryId.get(item.subCategoryId);
        if (bucket) {
          bucket.push(item);
        } else {
          itemsBySubCategoryId.set(item.subCategoryId, [item]);
        }
      }

      const categoryId = categoryIdByName.get(category);
      const subSections: SubCategorySection[] = (
        categoryId != null ? subCategoriesByCategoryId.get(categoryId) ?? [] : []
      )
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((subCategory) => ({ subCategory, items: itemsBySubCategoryId.get(subCategory.id) ?? [] }))
        .filter((section) => section.items.length > 0);

      sections.push({ category, ungroupedItems, subSections, totalCount: matches.length });
    }

    return sections;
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
      const sectionTitle = root.querySelector('h2.category-title') as HTMLElement | null;
      const stickyPanel = root.querySelector('.menu-sticky-panel') as HTMLElement | null;
      if (!sectionTitle || !stickyPanel) {
        return;
      }

      const rail = root.querySelector('.category-rail') as HTMLElement | null;
      const railStackedAboveContent = window.innerWidth < 1024;
      const railHeight = railStackedAboveContent ? (rail?.getBoundingClientRect().height ?? 0) : 0;

      const stickyOffset = stickyPanel.getBoundingClientRect().height + railHeight;
      const targetTop = sectionTitle.getBoundingClientRect().top + window.scrollY - stickyOffset;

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

  private readonly loadedItemImages = signal<ReadonlySet<number>>(new Set());

  isItemImageLoaded(itemId: number): boolean {
    return this.loadedItemImages().has(itemId);
  }

  onItemImageLoad(itemId: number): void {
    this.loadedItemImages.update((current) => new Set(current).add(itemId));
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
