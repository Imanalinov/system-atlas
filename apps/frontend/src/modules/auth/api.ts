// Отвечает за REST-запросы авторизации.

import { apiRequest } from '../../shared/api/http';
import type {
  AuthSuccessResponse,
  ConfirmEmailPayload,
  CurrentUser,
  LoginPayload,
  LoginResponse,
  PasswordResetCodeSentResponse,
  PasswordResetCompletedResponse,
  RegisterPayload,
  RequestPasswordResetPayload,
  ResetPasswordPayload,
  VerificationSentResponse,
} from './types';

export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<LoginResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<VerificationSentResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  confirmEmail: (payload: ConfirmEmailPayload) =>
    apiRequest<AuthSuccessResponse>('/auth/confirm-email', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  resendConfirmationCode: (email: string) =>
    apiRequest<VerificationSentResponse>('/auth/resend-confirmation-code', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    }),

  requestPasswordReset: (payload: RequestPasswordResetPayload) =>
    apiRequest<PasswordResetCodeSentResponse>('/auth/request-password-reset', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  resetPassword: (payload: ResetPasswordPayload) =>
    apiRequest<PasswordResetCompletedResponse>('/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  me: () => apiRequest<CurrentUser>('/auth/me'),

  logout: () =>
    apiRequest<void>('/auth/logout', {
      method: 'POST',
    }),
};
