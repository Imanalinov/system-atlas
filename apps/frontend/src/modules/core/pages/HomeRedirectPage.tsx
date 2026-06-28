// Отвечает за стартовый authenticated маршрут и выбор первого workspace.

import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { useAuth } from '../../auth/authContext';
import { mainApi } from '../api';

export function HomeRedirectPage() {
  const { t } = useTranslation('core');
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;

    mainApi
      .getWorkspaces()
      .then((workspaces) => {
        if (workspaces[0]) {
          navigate(`/main/workspaces/${workspaces[0].id}/projects`, { replace: true });
        }
      })
      .catch((caught) => setError(getFriendlyErrorMessage(caught)));
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) return <Navigate to="/auth/login" replace />;

  return (
    <main className="bg-background flex min-h-screen items-center justify-center px-4">
      <div className="grid max-w-sm gap-4 text-center">
        <div className="text-muted-foreground flex items-center justify-center gap-2 text-sm">
          <Loader2 className="size-4 animate-spin" />
          {t('home.loadingWorkspace')}
        </div>
        <StatusMessage message={error} tone="error" />
      </div>
    </main>
  );
}
