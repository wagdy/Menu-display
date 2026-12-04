import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CustomerCampaignProgress } from '../../../core/models/campaign.model';
import { LoyaltyMe } from '../../../core/models/loyalty.model';
import { AuthService } from '../../../core/services/auth.service';
import { CampaignService } from '../../../core/services/campaign.service';
import { Language, LanguageService } from '../../../core/services/language.service';
import { LoyaltyService } from '../../../core/services/loyalty.service';
import { TierService } from '../../../core/services/tier.service';
import { LoyaltyRewardsComponent } from './loyalty-rewards.component';

describe('LoyaltyRewardsComponent punch cards', () => {
  const sampleMe: LoyaltyMe = {
    appUserId: 'user-123',
    currentPoints: 100,
    totalLifetimePoints: 100,
    membershipTier: 'Bronze',
    referralCode: 'OTK123',
    redemptionValuePer100Points: 10,
    pointsMonetaryValue: 10,
    appleWalletAvailable: false,
    googleWalletAvailable: false
  };

  function setup(campaigns: CustomerCampaignProgress[], language: Language = 'ar') {
    const langSignal = signal<Language>(language);
    const meSignal = signal<LoyaltyMe | null>(sampleMe);
    const campaignsSignal = signal<CustomerCampaignProgress[]>(campaigns);

    TestBed.configureTestingModule({
      imports: [LoyaltyRewardsComponent],
      providers: [
        provideNoopAnimations(),
        { provide: LoyaltyService, useValue: { me: meSignal, getMe: () => of(sampleMe) } },
        { provide: CampaignService, useValue: { myProgress: campaignsSignal, getMyProgress: () => of(campaigns) } },
        { provide: TierService, useValue: { getAll: () => of([]) } },
        {
          provide: AuthService,
          useValue: { currentUser: signal({ id: 'user-123', email: '', fullName: 'Wagdy', role: 'Customer' }) }
        },
        {
          provide: LanguageService,
          useValue: { language: langSignal, isArabic: () => langSignal() === 'ar' }
        }
      ]
    });

    const fixture = TestBed.createComponent(LoyaltyRewardsComponent);
    fixture.detectChanges();
    return fixture;
  }

  const baseCampaign: CustomerCampaignProgress = {
    campaignId: 'coffee-club',
    campaignTitle: 'Coffee Club',
    campaignDescription: "Buy 5 coffees and we'll treat you to your 6th FREE!",
    targetPunches: 5,
    currentPunches: 0,
    rewardsEarned: 0,
    endDate: null
  };

  it('shows 0/5 in LTR and hides ready badge & reward banner for a new customer (0 stamps, 0 rewards)', () => {
    const fixture = setup([{ ...baseCampaign, currentPunches: 0, rewardsEarned: 0 }], 'ar');
    const el = fixture.nativeElement as HTMLElement;

    const ringLabel = el.querySelector('.progress-ring-label') as HTMLElement;
    expect(ringLabel.getAttribute('dir')).toBe('ltr');
    expect(ringLabel.textContent?.replace(/\s+/g, '')).toBe('0/5');

    const circle = el.querySelector('.progress-ring-fill') as SVGCircleElement;
    const dasharray = Number(circle.getAttribute('stroke-dasharray'));
    const dashoffset = Number(circle.getAttribute('stroke-dashoffset'));
    expect(dashoffset).toBeCloseTo(dasharray, 1);

    expect(el.querySelector('.status-badge.ready')).toBeNull();
    expect(el.querySelector('.reward-banner')).toBeNull();
    expect(el.querySelector('.remaining-hint')?.textContent).toContain('5 أختام');
  });

  it('shows 4/5 in LTR with 80% ring fill and no free reward banner for 4 stamps, 0 rewards', () => {
    const fixture = setup([{ ...baseCampaign, currentPunches: 4, rewardsEarned: 0 }], 'ar');
    const el = fixture.nativeElement as HTMLElement;

    const ringLabel = el.querySelector('.progress-ring-label') as HTMLElement;
    expect(ringLabel.getAttribute('dir')).toBe('ltr');
    expect(ringLabel.textContent?.replace(/\s+/g, '')).toBe('4/5');

    const circle = el.querySelector('.progress-ring-fill') as SVGCircleElement;
    const dasharray = Number(circle.getAttribute('stroke-dasharray'));
    const dashoffset = Number(circle.getAttribute('stroke-dashoffset'));
    expect(dashoffset).toBeCloseTo(dasharray * 0.2, 1);

    expect(el.querySelector('.status-badge.ready')).toBeNull();
    expect(el.querySelector('.status-badge.almost')).not.toBeNull();
    expect(el.querySelector('.reward-banner')).toBeNull();
  });

  it('shows ready badge and exact available reward count when rewards are genuinely earned', () => {
    const fixture = setup([{ ...baseCampaign, currentPunches: 1, rewardsEarned: 2 }], 'ar');
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.status-badge.ready')).not.toBeNull();
    expect(el.querySelector('.reward-banner')?.textContent).toContain('لديك 2 مكافأة مجانية');
    expect(el.querySelector('.remaining-hint')).toBeNull();
  });

  it('subtracts rewardsRedeemed when present so redeemed rewards do not show as available', () => {
    const fixture = setup(
      [{ ...baseCampaign, currentPunches: 2, rewardsEarned: 5, rewardsRedeemed: 5 }],
      'ar'
    );
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.status-badge.ready')).toBeNull();
    expect(el.querySelector('.reward-banner')).toBeNull();
  });
});
