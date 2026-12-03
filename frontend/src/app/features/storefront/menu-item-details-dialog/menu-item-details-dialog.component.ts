import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MenuItem, MenuItemVariant } from '../../../core/models/menu-item.model';
import { LocalNamePipe } from '../../../shared/pipes/local-name.pipe';
import { offerOf } from '../../../shared/utils/menu-offer.util';
import { PriceDisplayPipe } from '../../../shared/pipes/price-display.pipe';
import { UiLabelPipe } from '../../../shared/pipes/ui-label.pipe';
import { LanguageService } from '../../../core/services/language.service';

export interface MenuItemDetailsDialogData {
  menuItem: MenuItem;
}

@Component({
  selector: 'app-menu-item-details-dialog',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    LocalNamePipe,
    PriceDisplayPipe,
    UiLabelPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './menu-item-details-dialog.component.html',
  styleUrl: './menu-item-details-dialog.component.scss'
})
export class MenuItemDetailsDialogComponent {
  protected readonly languageService = inject(LanguageService);
  private readonly ref = inject(MatDialogRef<MenuItemDetailsDialogComponent>);
  readonly data: MenuItemDetailsDialogData = inject(MAT_DIALOG_DATA);

  protected readonly offer = computed(() => offerOf(this.data.menuItem));

  readonly variants: MenuItemVariant[] = [...(this.data.menuItem.variants ?? [])].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.price - b.price
  );

  readonly hasVariants = this.variants.length > 0;
  readonly availableVariants = this.variants.filter((v) => v.isAvailable);
  readonly allVariantsSoldOut = this.hasVariants && this.availableVariants.length === 0;
  readonly priceFromAddOns = this.data.menuItem.isPriceBasedOnAddons === true;
  readonly isPricedOnRequest = !this.priceFromAddOns && !this.hasVariants && this.data.menuItem.price <= 0;

  readonly displayVariant: MenuItemVariant | null =
    this.availableVariants[0] ?? this.variants[0] ?? null;

  close(): void {
    this.ref.close();
  }
}
