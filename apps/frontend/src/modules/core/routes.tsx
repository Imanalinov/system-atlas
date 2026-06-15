// Отвечает за маршруты модуля core (main) под префиксом /main.

import type { RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { MainOutlet } from './MainOutlet';
import { WorkspaceProjectsPage } from './pages/WorkspaceProjectsPage';
import { WorkspaceInvitationsPage } from './pages/WorkspaceInvitationsPage';
import { ProjectDiagramsPage } from './pages/ProjectDiagramsPage';
import { AcceptInvitationPage } from './pages/AcceptInvitationPage';

// Layout модуля main — это MainOutlet с сайдбаром; общего shell между модулями нет.
export const mainRoutes: RouteObject = {
  path: 'main',
  element: (
    <RequireAuth>
      <MainOutlet />
    </RequireAuth>
  ),
  children: [
    {
      path: 'workspaces/:workspaceId',
      children: [
        {
          path: 'projects',
          element: <WorkspaceProjectsPage />
        },
        {
          path: 'settings',
          children: [
            {
              path: 'invitations',
              element: <WorkspaceInvitationsPage />
            }
          ]
        }
      ]
    },
    {
      path: 'projects/:projectId/diagrams',
      element: <ProjectDiagramsPage />
    },
    {
      path: 'invitations/accept',
      element: <AcceptInvitationPage />
    }
  ]
};
