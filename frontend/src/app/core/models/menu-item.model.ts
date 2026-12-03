import { AddOn } from './add-on.model';

export interface MenuItem {
  id: number;
  name: string;
  nameAr?: string | null;
  description?: string | null;
  descriptionAr?: string | null;
  price: number;
  category: string;
  subCategoryId?: number | null;
  subCategoryName?: string | null;
  imageUrl?: string | null;
  isAvailable: boolean;
  priceNote?: string | null;
  isPriceBasedOnAddons?: boolean;
  isOffer?: boolean;
  originalPrice?: number | null;
  discountPercentage?: number | null;
  variants: MenuItemVariant[];
  addOns: AddOn[];
}

export interface MenuItemVariant {
  id: number;
  name: string;
  nameAr?: string | null;
  price: number;
  displayOrder: number;
  isAvailable: boolean;
}

export interface MenuItemFilter {
  searchQuery?: string;
  categoryId?: number;
  isAvailable?: boolean;
  hasAddons?: boolean;
}
