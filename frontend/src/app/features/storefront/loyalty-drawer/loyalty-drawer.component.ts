import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { AuthService } from '../../../core/services/auth.service';
import { LanguageService } from '../../../core/services/language.service';
import { UiLabelPipe } from '../../../shared/pipes/ui-label.pipe';
import { apiErrorMessage } from '../../../shared/utils/api-error.util';
import {
  EGYPT_MOBILE_PATTERN,
  NAME_PATTERN,
  normalizeEgyptMobile
} from '../../../shared/utils/validation-patterns.util';
import { LoyaltyRewardsComponent } from '../loyalty-rewards/loyalty-rewards.component';

export interface DrawerHandle {
  close(): void;
}

export type LoyaltyAuthMode = 'login' | 'register' | 'forgot';

@Component({
  selector: 'app-loyalty-drawer',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    MatProgressSpinnerModule,
    UiLabelPipe,
    LoyaltyRewardsComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './loyalty-drawer.component.html',
  styleUrl: './loyalty-drawer.component.scss'
})
export class LoyaltyDrawerComponent {
  private readonly fb = inject(FormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly authService = inject(AuthService);
  protected readonly languageService = inject(LanguageService);

  readonly drawer = input.required<DrawerHandle>();

  readonly authMode = signal<LoyaltyAuthMode>('login');
  readonly forgotStep = signal<1 | 2>(1);

  readonly loginLoading = signal(false);
  readonly loginError = signal<string | null>(null);
  readonly registerLoading = signal(false);
  readonly registerError = signal<string | null>(null);
  readonly forgotLoading = signal(false);
  readonly forgotError = signal<string | null>(null);

  readonly loginForm = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required]],
    rememberMe: [true]
  });

  readonly registerForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(200), Validators.pattern(NAME_PATTERN)]],
    phoneNumber: ['', [Validators.required, Validators.pattern(EGYPT_MOBILE_PATTERN)]],
    password: ['', [Validators.required, Validators.minLength(8)]]
  });

  readonly forgotRequestForm = this.fb.nonNullable.group({
    phone: ['', [Validators.required, Validators.pattern(EGYPT_MOBILE_PATTERN)]]
  });

  readonly forgotResetForm = this.fb.nonNullable.group({
    otp: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    newPassword: ['', [Validators.required, Validators.minLength(8)]]
  });

  setMode(mode: LoyaltyAuthMode): void {
    this.authMode.set(mode);
    this.loginError.set(null);
    this.registerError.set(null);
    this.forgotError.set(null);
    if (mode === 'forgot') {
      this.forgotStep.set(1);
    }
  }

  onRegisterPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = normalizeEgyptMobile(input.value);
    if (cleaned !== input.value) {
      input.value = cleaned;
      this.registerForm.controls.phoneNumber.setValue(cleaned);
    }
  }

  onForgotPhoneInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = normalizeEgyptMobile(input.value);
    if (cleaned !== input.value) {
      input.value = cleaned;
      this.forgotRequestForm.controls.phone.setValue(cleaned);
    }
  }

  submitLogin(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loginLoading.set(true);
    this.loginError.set(null);

    const raw = this.loginForm.getRawValue();
    this.authService
      .login({
        identifier: raw.identifier.trim(),
        password: raw.password,
        rememberMe: raw.rememberMe
      })
      .subscribe({
        next: () => {
          this.loginLoading.set(false);
          this.loginForm.controls.password.setValue('');
        },
        error: (err) => {
          this.loginLoading.set(false);
          const fallback = this.languageService.isArabic()
            ? 'تعذر تسجيل الدخول. تأكد من الرقم وكلمة المرور.'
            : 'Sign in failed. Please check your phone number and password.';
          this.loginError.set(apiErrorMessage(err, fallback));
        }
      });
  }

  submitRegister(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.registerLoading.set(true);
    this.registerError.set(null);

    const raw = this.registerForm.getRawValue();
    this.authService
      .register({
        fullName: raw.fullName.trim(),
        phoneNumber: raw.phoneNumber,
        password: raw.password
      })
      .subscribe({
        next: () => {
          this.registerLoading.set(false);
          this.registerForm.reset({ fullName: '', phoneNumber: '', password: '' });
          const message = this.languageService.isArabic()
            ? 'أهلاً بك في برنامج ولاء أوتانتيك! تم إنشاء بطاقتك بنجاح.'
            : 'Welcome to Otantik Loyalty! Your card is ready.';
          this.snackBar.open(message, undefined, { duration: 4500, verticalPosition: 'top' });
        },
        error: (err) => {
          this.registerLoading.set(false);
          const fallback = this.languageService.isArabic()
            ? 'تعذر إنشاء الحساب. يرجى المحاولة مرة أخرى.'
            : 'Registration failed. Please try again.';
          this.registerError.set(apiErrorMessage(err, fallback));
        }
      });
  }

  submitForgotRequest(): void {
    if (this.forgotRequestForm.invalid) {
      this.forgotRequestForm.markAllAsTouched();
      return;
    }

    this.forgotLoading.set(true);
    this.forgotError.set(null);

    this.authService.forgotPassword({ phoneNumber: this.forgotRequestForm.getRawValue().phone }).subscribe({
      next: () => {
        this.forgotLoading.set(false);
        this.forgotStep.set(2);
      },
      error: (err) => {
        this.forgotLoading.set(false);
        const fallback = this.languageService.isArabic()
          ? 'تعذر إرسال الكود. يرجى المحاولة مرة أخرى.'
          : 'Failed to send the code. Please try again.';
        this.forgotError.set(apiErrorMessage(err, fallback));
      }
    });
  }

  submitForgotReset(): void {
    if (this.forgotResetForm.invalid) {
      this.forgotResetForm.markAllAsTouched();
      return;
    }

    this.forgotLoading.set(true);
    this.forgotError.set(null);

    const phone = this.forgotRequestForm.getRawValue().phone;
    const raw = this.forgotResetForm.getRawValue();
    this.authService
      .resetPassword({
        phoneNumber: phone,
        otp: raw.otp,
        newPassword: raw.newPassword
      })
      .subscribe({
        next: () => {
          this.forgotLoading.set(false);
          this.forgotResetForm.reset({ otp: '', newPassword: '' });
          this.loginForm.patchValue({ identifier: phone, password: '' });
          this.setMode('login');
          const msg = this.languageService.isArabic()
            ? 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.'
            : 'Password reset successfully. Please sign in.';
          this.snackBar.open(msg, undefined, { duration: 4500, verticalPosition: 'top' });
        },
        error: (err) => {
          this.forgotLoading.set(false);
          const fallback = this.languageService.isArabic()
            ? 'تعذر تحديث كلمة المرور. تأكد من صحة الكود.'
            : 'Failed to reset your password. Please check the code and try again.';
          this.forgotError.set(apiErrorMessage(err, fallback));
        }
      });
  }

  signOut(): void {
    this.authService.logout();
    this.setMode('login');
  }

  resetOnClose(): void {
    this.loginError.set(null);
    this.registerError.set(null);
    this.forgotError.set(null);
    if (this.authMode() === 'forgot') {
      this.authMode.set('login');
      this.forgotStep.set(1);
    }
  }
}
