import { MenuItem } from '../../core/models/menu-item.model';

// An item on offer (one made here, or Costing's: a combo or single-item offer sold below its dishes'
// own prices): the price it is cheaper than, struck through beside its price, and the saving as a
// badge. None for an item with sizes (each size carries its own price) or one priced on the day.
export interface MenuOffer {
  was: number;
  percent: number | null;
}

export function offerOf(item: MenuItem): MenuOffer | null {
  if (!item.isOffer || item.originalPrice == null || !(item.price > 0) || item.originalPrice <= item.price || (item.variants?.length ?? 0) > 0) {
    return null;
  }
  return { was: item.originalPrice, percent: item.discountPercentage ?? null };
}
