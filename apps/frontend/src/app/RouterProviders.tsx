// Подключает auth runtime для приватных и auth-маршрутов; public embed живёт вне него.

import { Outlet } from 'react-router-dom';
import { AuthProvider } from '@/modules/auth/AuthProvider';

export function RouterProviders() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}
