// Отвечает за маршруты модуля core (main) под префиксом /main.
// Layout и страницы грузятся лениво (code splitting по модулям).

import { Navigate, Outlet, type RouteObject } from 'react-router';
import { RequireAuth } from '@/modules/auth/RequireAuth';

export const createMainRoutes = ({
  workspaceSettingsRoutes,
}: {
  workspaceSettingsRoutes: RouteObject[];
}): RouteObject => ({
  path: 'main',
  element: (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  ),
  children: [
    {
      // Layout модуля main — это MainOutlet с сайдбаром; общего shell между модулями нет.
      lazy: async () => ({
        Component: (await import('./MainOutlet')).MainOutlet,
      }),
      children: [
        {
          // Голый /main рендерит только layout: он сам выбирает workspace по умолчанию.
          index: true,
          element: null,
        },
        {
          path: 'workspaces/:workspaceId',
          children: [
            {
              path: 'projects',
              lazy: async () => ({
                Component: (await import('./pages/WorkspaceProjectsPage'))
                  .WorkspaceProjectsPage,
              }),
            },
            {
              path: 'settings',
              children: [
                {
                  index: true,
                  lazy: async () => ({
                    Component: (await import('./pages/WorkspaceSettingsPage'))
                      .WorkspaceSettingsPage,
                  }),
                },
                {
                  // Приглашения объединены со страницей Members; старые ссылки редиректим.
                  path: 'invitations',
                  element: <Navigate to="../members" replace />,
                },
                {
                  path: 'members',
                  lazy: async () => ({
                    Component: (await import('./pages/WorkspaceMembersPage'))
                      .WorkspaceMembersPage,
                  }),
                },
                {
                  path: 'groups',
                  lazy: async () => ({
                    Component: (await import('./pages/WorkspaceGroupsPage'))
                      .WorkspaceGroupsPage,
                  }),
                },
                {
                  path: 'project-access',
                  lazy: async () => ({
                    Component: (
                      await import('./pages/WorkspaceProjectAccessPage')
                    ).WorkspaceProjectAccessPage,
                  }),
                },
                ...workspaceSettingsRoutes,
              ],
            },
          ],
        },
        {
          path: 'invitations/accept',
          lazy: async () => ({
            Component: (await import('./pages/AcceptInvitationPage'))
              .AcceptInvitationPage,
          }),
        },
      ],
    },
  ],
});
