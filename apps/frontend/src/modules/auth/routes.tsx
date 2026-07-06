// Отвечает за маршруты модуля auth под префиксом /auth (страницы грузятся лениво).

import type { RouteObject } from 'react-router-dom';

export const authRoutes: RouteObject = {
  path: 'auth',
  children: [
    {
      path: 'login',
      lazy: async () => ({ Component: (await import('./pages/LoginPage')).LoginPage }),
    },
    {
      path: 'register',
      lazy: async () => ({ Component: (await import('./pages/RegisterPage')).RegisterPage }),
    },
    {
      path: 'confirm-email',
      lazy: async () => ({
        Component: (await import('./pages/ConfirmEmailPage')).ConfirmEmailPage,
      }),
    },
    {
      path: 'request-password-reset',
      lazy: async () => ({
        Component: (await import('./pages/RequestPasswordResetPage')).RequestPasswordResetPage,
      }),
    },
    {
      path: 'reset-password',
      lazy: async () => ({
        Component: (await import('./pages/ResetPasswordPage')).ResetPasswordPage,
      }),
    },
  ],
};
