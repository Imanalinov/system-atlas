// Отвечает за маршруты приложения и auth guard.

import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../modules/auth/pages/LoginPage';
import { RegisterPage } from '../modules/auth/pages/RegisterPage';
import { ConfirmEmailPage } from '../modules/auth/pages/ConfirmEmailPage';
import { RequestPasswordResetPage } from '../modules/auth/pages/RequestPasswordResetPage';
import { ResetPasswordPage } from '../modules/auth/pages/ResetPasswordPage';
import { useAuth } from '../modules/auth/authContext';
import { DiagramPage } from '../directions/diagrams/pages/DiagramPage';
import { AcceptInvitationPage } from '../modules/core/pages/AcceptInvitationPage';
import { HomeRedirectPage } from '../modules/core/pages/HomeRedirectPage';
import { ProjectDiagramsPage } from '../modules/core/pages/ProjectDiagramsPage';
import { WorkspaceInvitationsPage } from '../modules/core/pages/WorkspaceInvitationsPage';
import { WorkspaceProjectsPage } from '../modules/core/pages/WorkspaceProjectsPage';
import { EditorPage } from '../directions/diagrams/pages/EditorPage';
import { PublicDiagramPage } from '../directions/diagrams/pages/PublicDiagramPage';

function RequireAuth({ children }: { children: JSX.Element }) {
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

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/confirm-email" element={<ConfirmEmailPage />} />
      <Route path="/request-password-reset" element={<RequestPasswordResetPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <HomeRedirectPage />
          </RequireAuth>
        }
      />
      <Route
        path="/workspaces/:workspaceId/projects"
        element={
          <RequireAuth>
            <WorkspaceProjectsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/workspaces/:workspaceId/settings/invitations"
        element={
          <RequireAuth>
            <WorkspaceInvitationsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/projects/:projectId/diagrams"
        element={
          <RequireAuth>
            <ProjectDiagramsPage />
          </RequireAuth>
        }
      />
      <Route
        path="/diagrams/:diagramId"
        element={
          <RequireAuth>
            <DiagramPage />
          </RequireAuth>
        }
      />
      <Route
        path="/invitations/accept"
        element={
          <RequireAuth>
            <AcceptInvitationPage />
          </RequireAuth>
        }
      />
      <Route path="/editor" element={<EditorPage />} />
      <Route path="/editor/:diagramId" element={<EditorPage />} />
      <Route path="/d/:publicId" element={<PublicDiagramPage />} />
    </Routes>
  );
}
