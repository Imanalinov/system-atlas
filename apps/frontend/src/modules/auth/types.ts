// Отвечает за типы пользователя и auth-контракты, синхронизированные с backend DTO.

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  lastSignedInAt?: string | null;
  isEmailVerified: boolean;
};

export type VerificationCode = {
  code: string;
  expiresAt: string;
};

export type AuthSuccessResponse = {
  accessToken: string;
  refreshTokenExpiresAt: string;
  user: CurrentUser;
};

export type EmailVerificationRequiredResponse = {
  status: 'email_verification_required';
  message: string;
  user: CurrentUser;
  verificationCode?: VerificationCode;
};

export type VerificationSentResponse = {
  status: 'verification_sent';
  message: string;
  verificationCode?: VerificationCode;
};

export type PasswordResetCodeSentResponse = {
  status: 'password_reset_code_sent';
  message: string;
  verificationCode?: VerificationCode;
};

export type PasswordResetCompletedResponse = {
  status: 'password_reset_completed';
  message: string;
};

export type LoginResponse = AuthSuccessResponse | EmailVerificationRequiredResponse;

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type ConfirmEmailPayload = {
  email: string;
  code: string;
};

export type RequestPasswordResetPayload = {
  email: string;
};

export type ResetPasswordPayload = {
  email: string;
  code: string;
  password: string;
  confirmPassword: string;
};

// Отличает успешную сессию от ответа с требованием подтвердить email.
export const isAuthSuccess = (response: LoginResponse): response is AuthSuccessResponse =>
  'accessToken' in response;
