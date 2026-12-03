/** Mirrors RestaurantDelivery.Core.DTOs.Loyalty.CustomerCampaignProgressResponse. */
export interface CustomerCampaignProgress {
  campaignId: string;
  campaignTitle: string;
  campaignDescription: string;
  targetPunches: number;
  currentPunches: number;
  rewardsEarned: number;
  endDate: string | null;
}

/**
 * Mirrors RestaurantDelivery.Core.DTOs.Loyalty.PunchUpdatedPayload - pushed over the
 * "PunchUpdated" SignalR event (see LoyaltyRealtimeService).
 */
export interface PunchUpdatedEvent {
  campaignId: string;
  campaignTitle: string;
  currentPunches: number;
  targetPunches: number;
  rewardsEarned: number;
  rewardEarnedThisPunch: boolean;
}
