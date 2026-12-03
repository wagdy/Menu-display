export interface RestaurantSettings {
  restaurantName?: string | null;
  guestWelcomeMessage?: string | null;
  logoUrl?: string | null;
  primaryColor: string;
  accentColor: string;
  headerColor: string;
  bodyColor: string;
  iconColor: string;
  backgroundImageUrl?: string | null;
  centerLogoUrl?: string | null;
  faviconUrl?: string | null;
  tabTitle?: string | null;
}
