// Отвечает за маршруты модуля core (main) под префиксом /main.

import { Navigate, type RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { MainOutlet } from './MainOutlet';
import { WorkspaceProjectsPage } from './pages/WorkspaceProjectsPage';
import { ProjectDiagramsPage } from './pages/ProjectDiagramsPage';
import { WorkspaceMembersPage } from './pages/WorkspaceMembersPage';
import { AcceptInvitationPage } from './pages/AcceptInvitationPage';
// Менеджер пресетов — страница направления diagrams, встроенная в settings-шелл core.
import { WorkspaceBlockPresetsPage } from '@/directions/diagrams/pages/WorkspaceBlockPresetsPage';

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
              // Приглашения объединены со страницей Members; старые ссылки редиректим.
              path: 'invitations',
              element: <Navigate to="../members" replace />
            },
            {
              path: 'members',
              element: <WorkspaceMembersPage />
            },
            {
              path: 'block-presets',
              element: <WorkspaceBlockPresetsPage />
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
