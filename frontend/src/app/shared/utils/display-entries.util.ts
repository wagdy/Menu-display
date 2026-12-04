import { Category } from '../../core/models/category.model';
import { MenuItem } from '../../core/models/menu-item.model';
import { deriveActiveCategoryNames } from './active-categories.util';

export interface CategoryDisplayEntry {
  kind: 'category';
  key: string;
  name: string;
  nameAr: string | null;
  imageUrl: string | null;
  displayOrder: number;
  category: Category | null;
}

export interface GroupDisplayEntry {
  kind: 'group';
  key: string;
  groupId: number;
  name: string;
  nameAr: string | null;
  imageUrl: string | null;
  displayOrder: number;
  children: Category[];
}

export type DisplayEntry = CategoryDisplayEntry | GroupDisplayEntry;

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/**
 * Collapses active categories sharing a non-null `categoryGroupId` into a single
 * top-level Group entry while leaving ungrouped categories as standalone entries.
 * Only categories with at least one available menu item are included.
 */
export function deriveDisplayEntries(categories: Category[], menuItems: MenuItem[]): DisplayEntry[] {
  const orderedCategories = [...categories].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)
  );
  const activeNames = deriveActiveCategoryNames(orderedCategories, menuItems);
  const byName = new Map(orderedCategories.map((c) => [c.name, c]));

  const groupsById = new Map<number, Category[]>();
  const entries: DisplayEntry[] = [];

  for (const name of activeNames) {
    const category = byName.get(name) ?? null;
    if (category && category.categoryGroupId != null) {
      const bucket = groupsById.get(category.categoryGroupId);
      if (bucket) {
        bucket.push(category);
      } else {
        groupsById.set(category.categoryGroupId, [category]);
      }
      continue;
    }

    entries.push({
      kind: 'category',
      key: `cat:${name}`,
      name,
      nameAr: cleanText(category?.nameAr),
      imageUrl: cleanText(category?.imageUrl),
      displayOrder: category?.displayOrder ?? Number.MAX_SAFE_INTEGER,
      category
    });
  }

  for (const [groupId, groupChildren] of groupsById.entries()) {
    const sortedChildren = [...groupChildren].sort(
      (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)
    );
    const primary = sortedChildren[0];
    const groupImage =
      sortedChildren.map((c) => cleanText(c.categoryGroupImageUrl)).find((u) => u !== null) ??
      sortedChildren.map((c) => cleanText(c.imageUrl)).find((u) => u !== null) ??
      null;
    const groupName =
      sortedChildren.map((c) => cleanText(c.categoryGroupName)).find((n) => n !== null) ??
      primary.name;
    const groupNameAr =
      sortedChildren.map((c) => cleanText(c.categoryGroupNameAr)).find((n) => n !== null) ??
      null;
    const groupOrder =
      primary.categoryGroupDisplayOrder ?? Math.min(...sortedChildren.map((c) => c.displayOrder));

    entries.push({
      kind: 'group',
      key: `group:${groupId}`,
      groupId,
      name: groupName,
      nameAr: groupNameAr,
      imageUrl: groupImage,
      displayOrder: groupOrder,
      children: sortedChildren
    });
  }

  return entries.sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));
}
