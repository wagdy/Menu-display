import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { QRCodeComponent } from 'angularx-qrcode';
import { LoyaltyService } from '../../../core/services/loyalty.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { TierService } from '../../../core/services/tier.service';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { CustomerCampaignProgress } from '../../../core/models/campaign.model';
import { Tier } from '../../../core/models/tier.model';
import { tierStyleClass } from '../../../shared/utils/tier-style.util';
import { TiltDirective } from '../../../shared/directives/tilt.directive';
import { UiLabelPipe } from '../../../shared/pipes/ui-label.pipe';

@Component({
  selector: 'app-loyalty-rewards',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    QRCodeComponent,
    TiltDirective,
    UiLabelPipe
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './loyalty-rewards.component.html',
  styleUrls: ['./loyalty-rewards.component.scss', './loyalty-punch-cards.scss']
})
export class LoyaltyRewardsComponent {
  private readonly loyaltyService = inject(LoyaltyService);
  private readonly campaignService = inject(CampaignService);
  private readonly tierService = inject(TierService);
  protected readonly authService = inject(AuthService);
  protected readonly languageService = inject(LanguageService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly walletError = signal<string | null>(null);
  readonly addingToAppleWallet = signal(false);
  readonly addingToGoogleWallet = signal(false);

  readonly me = this.loyaltyService.me;
  readonly campaigns = this.campaignService.myProgress;

  private readonly tiers = signal<Tier[]>([]);
  private readonly sortedTiers = computed(() => [...this.tiers()].sort((a, b) => a.minPoints - b.minPoints));

  private readonly currentTierIndex = computed(() => {
    const points = this.me()?.totalLifetimePoints ?? 0;
    const tiers = this.sortedTiers();
    let index = -1;
    for (let i = 0; i < tiers.length; i++) {
      const tier = tiers[i];
      if (tier.minPoints <= points && (tier.maxPoints === null || points <= tier.maxPoints)) {
        index = i;
      }
    }
    return index;
  });

  readonly nextTier = computed<Tier | null>(() => {
    const tiers = this.sortedTiers();
    const index = this.currentTierIndex();
    return index >= 0 && index + 1 < tiers.length ? tiers[index + 1] : null;
  });

  readonly tierProgressPercent = computed(() => {
    const me = this.me();
    const next = this.nextTier();
    if (!me || !next) {
      return 100;
    }

    const index = this.currentTierIndex();
    const rangeStart = index >= 0 ? this.sortedTiers()[index].minPoints : 0;
    const span = next.minPoints - rangeStart;
    if (span <= 0) {
      return 100;
    }

    return Math.min(100, Math.max(0, Math.round(((me.totalLifetimePoints - rangeStart) / span) * 100)));
  });

  readonly pointsToNextTier = computed(() => {
    const me = this.me();
    const next = this.nextTier();
    return me && next ? Math.max(0, next.minPoints - me.totalLifetimePoints) : 0;
  });

  constructor() {
    this.loyaltyService.getMe().subscribe({
      next: () => this.loading.set(false),
      error: () => {
        this.loading.set(false);
        this.errorMessage.set(
          this.languageService.isArabic()
            ? 'تعذر تحميل بطاقة الولاء. يرجى المحاولة لاحقاً.'
            : 'Failed to load your loyalty card. Please try again later.'
        );
      }
    });

    this.campaignService.getMyProgress().subscribe({ error: () => undefined });
    this.tierService.getAll().subscribe({
      next: (tiers) => this.tiers.set(tiers),
      error: () => undefined
    });
  }

  tierClass(tierName: string): string {
    return tierStyleClass(tierName);
  }

  readonly sortedCampaigns = computed(() => {
    return [...this.campaigns()].sort((a, b) => {
      const aReady = a.rewardsEarned > 0 ? 1 : 0;
      const bReady = b.rewardsEarned > 0 ? 1 : 0;
      if (aReady !== bReady) {
        return bReady - aReady;
      }

      return this.progressRatio(b) - this.progressRatio(a);
    });
  });

  private progressRatio(campaign: CustomerCampaignProgress): number {
    return campaign.targetPunches > 0 ? campaign.currentPunches / campaign.targetPunches : 0;
  }

  progressPercent(campaign: CustomerCampaignProgress): number {
    return Math.min(100, Math.round(this.progressRatio(campaign) * 100));
  }

  isReadyToRedeem(campaign: CustomerCampaignProgress): boolean {
    return campaign.rewardsEarned > 0;
  }

  isAlmostThere(campaign: CustomerCampaignProgress): boolean {
    return !this.isReadyToRedeem(campaign) && campaign.targetPunches - campaign.currentPunches === 1;
  }

  stampsFor(campaign: CustomerCampaignProgress): boolean[] {
    return Array.from({ length: campaign.targetPunches }, (_, i) => i < campaign.currentPunches);
  }

  addToAppleWallet(): void {
    this.walletError.set(null);
    this.addingToAppleWallet.set(true);

    this.loyaltyService.getAppleWalletPassBlob().subscribe({
      next: (blob) => {
        this.addingToAppleWallet.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      },
      error: () => {
        this.addingToAppleWallet.set(false);
        this.walletError.set(
          this.languageService.isArabic()
            ? 'بطاقة Apple Wallet غير متاحة حالياً.'
            : 'Apple Wallet is not available right now.'
        );
      }
    });
  }

  addToGoogleWallet(): void {
    this.walletError.set(null);
    this.addingToGoogleWallet.set(true);

    this.loyaltyService.getGoogleWalletSaveLink().subscribe({
      next: ({ saveUrl }) => {
        this.addingToGoogleWallet.set(false);
        window.open(saveUrl, '_blank', 'noopener');
      },
      error: () => {
        this.addingToGoogleWallet.set(false);
        this.walletError.set(
          this.languageService.isArabic()
            ? 'بطاقة Google Wallet غير متاحة حالياً.'
            : 'Google Wallet is not available right now.'
        );
      }
    });
  }
}
