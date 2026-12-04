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

const RING_RADIUS = 25;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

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

  readonly ringCircumference = RING_CIRCUMFERENCE;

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
      const aReady = this.availableRewardsFor(a) > 0 ? 1 : 0;
      const bReady = this.availableRewardsFor(b) > 0 ? 1 : 0;
      if (aReady !== bReady) {
        return bReady - aReady;
      }

      return this.progressRatio(b) - this.progressRatio(a);
    });
  });

  /**
   * Resolves the customer's genuinely available/redeemable reward count for a punch card.
   * Prefers explicit available/redeemable fields if provided by the API, otherwise subtracts
   * any redeemed count from `rewardsEarned`. Never falls back to `targetPunches` or `currentPunches`.
   */
  availableRewardsFor(campaign: CustomerCampaignProgress): number {
    if (typeof campaign.availableRewards === 'number') {
      return Math.max(0, Math.floor(campaign.availableRewards));
    }
    if (typeof campaign.redeemableRewards === 'number') {
      return Math.max(0, Math.floor(campaign.redeemableRewards));
    }
    const earned = typeof campaign.rewardsEarned === 'number' ? Math.max(0, Math.floor(campaign.rewardsEarned)) : 0;
    const redeemed =
      typeof campaign.rewardsRedeemed === 'number' ? Math.max(0, Math.floor(campaign.rewardsRedeemed)) : 0;
    return Math.max(0, earned - redeemed);
  }

  clampedPunches(campaign: CustomerCampaignProgress): number {
    const target = Math.max(0, campaign.targetPunches ?? 0);
    const current = Math.max(0, campaign.currentPunches ?? 0);
    return target > 0 ? Math.min(current, target) : current;
  }

  remainingPunches(campaign: CustomerCampaignProgress): number {
    const target = Math.max(0, campaign.targetPunches ?? 0);
    return Math.max(0, target - this.clampedPunches(campaign));
  }

  private progressRatio(campaign: CustomerCampaignProgress): number {
    const target = campaign.targetPunches ?? 0;
    if (target <= 0) {
      return 0;
    }
    return Math.min(1, Math.max(0, this.clampedPunches(campaign) / target));
  }

  ringDashOffset(campaign: CustomerCampaignProgress): number {
    return RING_CIRCUMFERENCE * (1 - this.progressRatio(campaign));
  }

  isReadyToRedeem(campaign: CustomerCampaignProgress): boolean {
    return this.availableRewardsFor(campaign) > 0;
  }

  isAlmostThere(campaign: CustomerCampaignProgress): boolean {
    return !this.isReadyToRedeem(campaign) && this.remainingPunches(campaign) === 1;
  }

  stampsFor(campaign: CustomerCampaignProgress): boolean[] {
    const target = Math.max(0, campaign.targetPunches ?? 0);
    const filled = this.clampedPunches(campaign);
    return Array.from({ length: target }, (_, i) => i < filled);
  }

  remainingHintText(campaign: CustomerCampaignProgress): string {
    const remaining = this.remainingPunches(campaign);
    if (this.languageService.isArabic()) {
      if (remaining === 1) {
        return 'متبقي ختم واحد للحصول على مكافأتك المجانية!';
      }
      if (remaining === 2) {
        return 'متبقي ختمان للحصول على مكافأتك المجانية';
      }
      return remaining <= 10
        ? `متبقي ${remaining} أختام للحصول على مكافأتك المجانية`
        : `متبقي ${remaining} ختم للحصول على مكافأتك المجانية`;
    }

    return remaining === 1
      ? '1 more stamp to unlock your free reward!'
      : `${remaining} more stamps to unlock your free reward`;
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
