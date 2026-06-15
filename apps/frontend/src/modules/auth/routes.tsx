// Отвечает за маршруты модуля auth под префиксом /auth.

import type { RouteObject } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage';
import { RequestPasswordResetPage } from './pages/RequestPasswordResetPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';

export const authRoutes: RouteObject = {
  path: 'auth',
  children: [
    { path: 'login', element: <LoginPage /> },
    { path: 'register', element: <RegisterPage /> },
    { path: 'confirm-email', element: <ConfirmEmailPage /> },
    { path: 'request-password-reset', element: <RequestPasswordResetPage /> },
    { path: 'reset-password', element: <ResetPasswordPage /> },
  ],
};
