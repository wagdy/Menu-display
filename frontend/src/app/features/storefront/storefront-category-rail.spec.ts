import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { MenuItem } from '../../core/models/menu-item.model';
import { AuthService } from '../../core/services/auth.service';
import { CategoryService } from '../../core/services/category.service';
import { MenuItemService } from '../../core/services/menu-item.service';
import { SettingsService } from '../../core/services/settings.service';
import { SubCategoryService } from '../../core/services/sub-category.service';
import { StorefrontComponent } from './storefront.component';

function makeItem(id: number, name: string, category: string): MenuItem {
  return {
    id,
    name,
    nameAr: null,
    description: null,
    price: 100,
    category,
    imageUrl: null,
    isAvailable: true,
    variants: [],
    addOns: [],
    isOffer: false,
    originalPrice: null,
    discountPercentage: null
  } as MenuItem;
}

describe('StorefrontComponent category rail auto-scroll', () => {
  const categories = [
    { id: 1, name: 'Combos & offers', nameAr: 'العروض والوجبات المجمعة', displayOrder: 1, imageUrl: null },
    { id: 2, name: 'Breakfast', nameAr: 'الفطار', displayOrder: 2, imageUrl: null },
    { id: 3, name: 'Arayes', nameAr: 'عرايس', displayOrder: 3, imageUrl: null }
  ];

  const items = [
    makeItem(1, 'Combo 1', 'Combos & offers'),
    makeItem(2, 'Foul', 'Breakfast'),
    makeItem(3, 'Meat Arayes', 'Arayes')
  ];

  async function waitForScrollTimer(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 120));
  }

  it('auto-scrolls the active category pill into view on initial deep-link and route changes', async () => {
    const queryParamMap$ = new BehaviorSubject(convertToParamMap({ category: 'Arayes' }));
    const scrollSpy = spyOn(HTMLElement.prototype, 'scrollIntoView');

    TestBed.configureTestingModule({
      imports: [StorefrontComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: ActivatedRoute, useValue: { queryParamMap: queryParamMap$.asObservable() } },
        { provide: MenuItemService, useValue: { getAvailable: () => of(items), invalidateAvailable: () => undefined } },
        {
          provide: CategoryService,
          useValue: { getAllShared: () => of(categories), loadActiveCategoryNames: () => undefined, activeCategories: signal(categories) }
        },
        { provide: SubCategoryService, useValue: { getAll: () => of([]) } },
        { provide: MatDialog, useValue: { open: jasmine.createSpy('open') } },
        { provide: AuthService, useValue: { isAuthenticated: signal(false), currentUser: signal(null) } },
        { provide: SettingsService, useValue: { settings: signal({ restaurantName: 'Otantik', guestWelcomeMessage: null }) } }
      ]
    });

    const fixture = TestBed.createComponent(StorefrontComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await waitForScrollTimer();

    const host = fixture.nativeElement as HTMLElement;
    const arayesPill = host.querySelector<HTMLElement>('.category-rail [data-category-id="cat:Arayes"]');
    expect(arayesPill).not.toBeNull();
    expect(arayesPill?.classList.contains('active')).toBeTrue();
    expect(scrollSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({
        inline: 'center',
        block: 'nearest'
      })
    );
    expect(scrollSpy.calls.mostRecent().object).toBe(arayesPill!);

    scrollSpy.calls.reset();

    // Simulate navigating to another category (e.g. via side drawer or browser Back/Forward)
    queryParamMap$.next(convertToParamMap({ category: 'Breakfast' }));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await waitForScrollTimer();

    const breakfastPill = host.querySelector<HTMLElement>('.category-rail [data-category-id="cat:Breakfast"]');
    expect(breakfastPill).not.toBeNull();
    expect(breakfastPill?.classList.contains('active')).toBeTrue();
    expect(scrollSpy).toHaveBeenCalledWith(
      jasmine.objectContaining({
        inline: 'center',
        block: 'nearest'
      })
    );
    expect(scrollSpy.calls.mostRecent().object).toBe(breakfastPill!);
  });
});
