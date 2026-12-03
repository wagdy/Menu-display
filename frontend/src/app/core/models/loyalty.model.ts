export type MembershipTier = string;

/** Mirrors RestaurantDelivery.Core.DTOs.Loyalty.LoyaltyMeResponse. */
export interface LoyaltyMe {
  appUserId: string;
  currentPoints: number;
  totalLifetimePoints: number;
  membershipTier: MembershipTier;
  referralCode: string;
  redemptionValuePer100Points: number;
  pointsMonetaryValue: number;
  appleWalletAvailable: boolean;
  googleWalletAvailable: boolean;
}

/**
 * Mirrors RestaurantDelivery.Core.DTOs.Loyalty.PointsUpdatedPayload - pushed over the
 * "PointsUpdated" SignalR event (see LoyaltyRealtimeService).
 */
export interface PointsUpdatedEvent {
  currentPoints: number;
  totalLifetimePoints: number;
  membershipTier: MembershipTier;
  tierUpgraded: boolean;
  pointsMonetaryValue: number;
}
