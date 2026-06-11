// Описывает контракты ответов auth API.
import { PublicUser } from '../../core/users/types/user-public.type';

export type VerificationCodeResponse = {
  code: string;
  expiresAt: Date;
};

export type VerificationSentResponse = {
  status: 'verification_sent';
  message: string;
  verificationCode?: VerificationCodeResponse;
};

export type EmailVerificationRequiredResponse = {
  status: 'email_verification_required';
  message: string;
  user: PublicUser;
  verificationCode?: VerificationCodeResponse;
};

export type AuthResponse = {
  accessToken: string;
  refreshTokenExpiresAt: Date;
  user: PublicUser;
};

export type AuthResponseWithRefreshToken = AuthResponse & {
  refreshToken: string;
};

export type PasswordResetCodeSentResponse = {
  status: 'password_reset_code_sent';
  message: string;
  verificationCode?: VerificationCodeResponse;
};

export type PasswordResetCompletedResponse = {
  status: 'password_reset_completed';
  message: string;
};
