// Отвечает за REST-запросы авторизации.

import { apiRequest } from '../../shared/api/http';
import type { AuthResponse, ConfirmEmailPayload, CurrentUser, LoginPayload, RegisterPayload } from './types';

export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  register: (payload: RegisterPayload) =>
    apiRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  confirmEmail: (payload: ConfirmEmailPayload) =>
    apiRequest<AuthResponse>('/auth/confirm-email', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    }),

  resendConfirmationCode: (email: string) =>
    apiRequest<void>('/auth/resend-confirmation-code', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    }),

  me: () => apiRequest<CurrentUser>('/auth/me'),

  logout: () =>
    apiRequest<void>('/auth/logout', {
      method: 'POST',
    }),
};
