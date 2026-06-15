// Отвечает за router-зависимые провайдеры и точку монтирования модульных роутов.
// Это не визуальный layout: общего UI-shell нет, layout приносит каждый модуль сам.

import { Outlet } from 'react-router-dom';
import { AuthProvider } from '@/modules/auth/AuthProvider';

export function RouterProviders() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}
