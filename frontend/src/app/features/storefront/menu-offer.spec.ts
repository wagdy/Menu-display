import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MenuItem } from '../../core/models/menu-item.model';
import { AuthService } from '../../core/services/auth.service';
import { CategoryService } from '../../core/services/category.service';
import { MenuItemService } from '../../core/services/menu-item.service';
import { SettingsService } from '../../core/services/settings.service';
import { SubCategoryService } from '../../core/services/sub-category.service';
import { offerOf } from '../../shared/utils/menu-offer.util';
import { MenuItemDetailsDialogComponent } from './menu-item-details-dialog/menu-item-details-dialog.component';
import { StorefrontComponent } from './storefront.component';

describe('an offer on the storefront', () => {
  const offer = {
    id: 9101,
    name: 'Ertugrul offer',
    nameAr: 'عرض ارطغل',
    description: null,
    price: 1675,
    category: 'Combos & offers',
    imageUrl: null,
    isAvailable: true,
    variants: [],
    addOns: [],
    isOffer: true,
    originalPrice: 3350,
    discountPercentage: 50
  } as MenuItem;

  const dish = {
    ...offer,
    id: 12,
    name: 'Ertugrul',
    nameAr: 'ارطغل',
    price: 3350,
    category: 'Grill',
    isOffer: false,
    originalPrice: null,
    discountPercentage: null
  } as MenuItem;

  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

  it('is an offer only when it sells below its original price, single-priced', () => {
    expect(offerOf(offer)).toEqual({ was: 3350, percent: 50 });
    expect(offerOf(dish)).toBeNull();
    expect(offerOf({ ...offer, originalPrice: 1675 })).toBeNull();
    expect(
      offerOf({
        ...offer,
        variants: [{ id: 1, name: 'Large', nameAr: null, price: 2000, displayOrder: 0, isAvailable: true }]
      })
    ).toBeNull();
  });

  it('shows the original price struck through and the saving on its menu card, the dish at its own price', async () => {
    const categories = [
      { id: 1, name: 'Combos & offers', nameAr: null, displayOrder: 1, imageUrl: null },
      { id: 2, name: 'Grill', nameAr: null, displayOrder: 2, imageUrl: null }
    ];
    TestBed.configureTestingModule({
      imports: [StorefrontComponent],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: MenuItemService, useValue: { getAvailable: () => of([offer, dish]), invalidateAvailable: () => undefined } },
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
    const el = fixture.nativeElement as HTMLElement;

    const page = fixture.componentInstance as StorefrontComponent;
    const open = (category: string) => {
      page.selectCategory(category);
      fixture.detectChanges();
    };

    open('Combos & offers');
    const card = el.querySelector('.menu-card-price')!;
    expect(text(card)).toContain('1675');
    expect(text(card.querySelector('del.menu-card-was'))).toBe('L.E 3,350.00');
    expect(text(el.querySelector('.menu-card-offer-badge'))).toBe('-50%');

    open('Grill');
    expect(text(el.querySelector('.menu-card-price'))).toContain('3350');
    expect(el.querySelector('del.menu-card-was')).toBeNull();
    expect(el.querySelector('.menu-card-offer-badge')).toBeNull();
  });

  it('shows them beside the price in the item’s details', () => {
    TestBed.configureTestingModule({
      imports: [MenuItemDetailsDialogComponent],
      providers: [
        provideNoopAnimations(),
        { provide: MAT_DIALOG_DATA, useValue: { menuItem: offer } },
        { provide: MatDialogRef, useValue: { close: jasmine.createSpy('close') } },
        { provide: SettingsService, useValue: { settings: signal({}) } }
      ]
    });
    const fixture = TestBed.createComponent(MenuItemDetailsDialogComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(text(el.querySelector('.base-price'))).toContain('L.E 1675.00');
    expect(text(el.querySelector('.base-price del.was-price'))).toBe('L.E 3350.00');
    expect(text(el.querySelector('.base-price .offer-badge'))).toBe('-50%');
  });
});
