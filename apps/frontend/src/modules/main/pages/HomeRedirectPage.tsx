// Отвечает за стартовый authenticated маршрут и выбор первого workspace.

import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { useAuth } from '../../auth/authContext';
import { mainApi } from '../api';

export function HomeRedirectPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) return;

    mainApi
      .getWorkspaces()
      .then((workspaces) => {
        if (workspaces[0]) {
          navigate(`/workspaces/${workspaces[0].id}/projects`, { replace: true });
        }
      })
      .catch((caught) => setError(getFriendlyErrorMessage(caught)));
  }, [isAuthenticated, navigate]);

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <main className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">System Atlas</p>
        <h1>Loading workspace</h1>
        <StatusMessage message={error} tone="error" />
      </div>
    </main>
  );
}
