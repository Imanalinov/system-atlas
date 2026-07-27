// Отвечает за auth guard для защищённых маршрутов.

import type { ReactElement } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './authContext';

export function RequireAuth({ children }: { children: ReactElement }) {
  const { isAuthenticated, isBootstrapping } = useAuth();

  if (isBootstrapping) {
    return (
      <main className="bg-background flex min-h-screen items-center justify-center">
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" />
          Loading...
        </div>
      </main>
    );
  }

  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;
  return children;
}
