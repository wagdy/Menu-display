import { Pipe, PipeTransform } from '@angular/core';
import { Language } from '../../core/services/language.service';

const UI_LABELS = {
  menu: { en: 'Menu', ar: 'المنيو' },
  loyaltyCard: { en: 'Loyalty Card', ar: 'بطاقة الولاء' },
  loyaltyButton: { en: 'بطاقة الولاء · Loyalty Card', ar: 'بطاقة الولاء · Loyalty Card' },
  drawerLoyaltySubtitle: {
    en: 'Earn points & enjoy Otantik rewards',
    ar: 'اجمع نقاطك واستمتع بمكافآت أوتانتيك'
  },
  drawerFooterBranch: {
    en: 'Otantik • Sidi Gaber Mall',
    ar: 'Otantik • سيدي جابر مول'
  },
  browseByCategory: { en: 'Browse by category', ar: 'تصفح حسب القسم' },
  noCategories: { en: 'No categories yet.', ar: 'لا توجد أقسام بعد.' },
  allCategories: { en: 'All Categories', ar: 'كل الأقسام' },
  all: { en: 'All', ar: 'الكل' },
  searchIn: { en: 'Search in', ar: 'ابحث في' },
  noItemsMatch: { en: 'No items match your search.', ar: 'لا توجد أصناف تطابق بحثك.' },
  noItemsInCategory: { en: 'No items in this category yet.', ar: 'لا توجد أصناف في هذا القسم حالياً.' },
  noMenuItems: { en: 'No menu items available right now.', ar: 'لا توجد أصناف متاحة حالياً.' },
  menuLoadError: {
    en: 'Failed to load the menu. Please try again later.',
    ar: 'تعذر تحميل المنيو. يرجى المحاولة لاحقاً.'
  },
  outOfStock: { en: 'Out of stock', ar: 'غير متوفر حالياً' },
  sizesAndPrices: { en: 'Sizes & Prices', ar: 'الأحجام والأسعار' },
  addonsAndModifiers: { en: 'Add-ons & Modifiers', ar: 'الإضافات' },
  free: { en: 'Free', ar: 'مجاني' },
  close: { en: 'Close', ar: 'إغلاق' },
  allSizesSoldOut: {
    en: 'Every size of this item is currently out of stock.',
    ar: 'جميع أحجام هذا الصنف غير متوفرة حالياً.'
  },
  pricedByAddonsHint: {
    en: 'This item is priced according to the add-ons you choose.',
    ar: 'يتم تسعير هذا الصنف حسب الإضافات المختارة.'
  },
  priceOnRequestHint: {
    en: 'Ask your server for today’s price.',
    ar: 'اسأل الكابتن عن سعر اليوم.'
  },
  // Loyalty drawer & card
  signIn: { en: 'Sign In', ar: 'تسجيل الدخول' },
  register: { en: 'New Member', ar: 'عضو جديد' },
  signInSubtitle: {
    en: 'Access your points, QR code, and punch cards',
    ar: 'اعرض نقاطك وكود QR وكروت الطوابع'
  },
  registerSubtitle: {
    en: 'Join Otantik Loyalty and start earning points today',
    ar: 'انضم لبرنامج ولاء أوتانتيك وابدأ جمع النقاط'
  },
  phoneOrEmail: { en: 'Phone Number or Email', ar: 'رقم الهاتف أو البريد الإلكتروني' },
  phoneNumber: { en: 'Phone Number', ar: 'رقم الهاتف' },
  fullName: { en: 'Full Name', ar: 'الاسم الكامل' },
  password: { en: 'Password', ar: 'كلمة المرور' },
  rememberMe: { en: 'Remember me', ar: 'تذكرني' },
  forgotPassword: { en: 'Forgot / Change Password?', ar: 'نسيت / تغيير كلمة المرور؟' },
  createAccount: { en: 'Create Loyalty Account', ar: 'إنشاء حساب الولاء' },
  signOutSwitch: { en: 'Sign out / Switch account', ar: 'تسجيل الخروج / تبديل الحساب' },
  backToSignIn: { en: 'Back to Sign In', ar: 'العودة لتسجيل الدخول' },
  sendResetCode: { en: 'Send WhatsApp Code', ar: 'إرسال كود واتساب' },
  resetCodeLabel: { en: '6-digit WhatsApp Code', ar: 'كود واتساب (6 أرقام)' },
  newPassword: { en: 'New Password', ar: 'كلمة المرور الجديدة' },
  resetPasswordBtn: { en: 'Reset Password', ar: 'تحديث كلمة المرور' },
  loyaltyMember: { en: 'Loyalty Member', ar: 'عضو الولاء' },
  points: { en: 'Points', ar: 'النقاط' },
  referralCode: { en: 'Referral Code', ar: 'كود الدعوة' },
  scanHint: {
    en: 'Show this QR code to the cashier or captain to earn & redeem points',
    ar: 'اعرض كود QR للكاشير أو الكابتن لكسب واستبدال النقاط'
  },
  maxTierReached: {
    en: "You've reached our top tier — thank you for your loyalty!",
    ar: 'وصلت لأعلى فئة في برنامج الولاء — شكراً لولائك!'
  },
  readyToRedeem: { en: 'Ready to redeem', ar: 'جاهز للاستبدال' },
  onePunchToGo: { en: '1 punch to go!', ar: 'متبقي طابع واحد!' },
  addToAppleWallet: { en: 'Add to Apple Wallet', ar: 'إضافة إلى Apple Wallet' },
  addToGoogleWallet: { en: 'Add to Google Wallet', ar: 'إضافة إلى Google Wallet' },
  updatingApp: {
    en: 'Updating to the latest version…',
    ar: 'جارِ تحديث التطبيق للنسخة الأحدث...'
  }
} as const satisfies Record<string, { en: string; ar: string }>;

export type UiLabelKey = keyof typeof UI_LABELS;

export function uiLabel(key: UiLabelKey, language: Language): string {
  return UI_LABELS[key][language];
}

@Pipe({ name: 'uiLabel', standalone: true })
export class UiLabelPipe implements PipeTransform {
  transform(key: UiLabelKey, language: Language): string {
    return uiLabel(key, language);
  }
}
