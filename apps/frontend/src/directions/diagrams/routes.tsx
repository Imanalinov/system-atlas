// Отвечает за маршруты направления diagrams под префиксом /diagrams.
// Страницы и ReactFlowProvider грузятся лениво: редактор не попадает в eager-чанк.

import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';

export const diagramsWorkspaceSettingsRoutes: RouteObject[] = [
  {
    path: 'published-diagrams',
    lazy: async () => ({
      Component: (
        await import('./publishing/pages/WorkspacePublishedDiagramsPage')
      ).WorkspacePublishedDiagramsPage,
    }),
  },
  {
    path: 'block-presets',
    lazy: async () => ({
      Component: (
        await import('./block-presets/pages/WorkspaceBlockPresetsPage')
      ).WorkspaceBlockPresetsPage,
    }),
  },
];

export const diagramsRoutes: RouteObject = {
  path: 'diagrams',
  element: (
    <RequireAuth>
      <Outlet />
    </RequireAuth>
  ),
  children: [
    {
      // Layout направления — собственный ReactFlowProvider (в lazy-чанке вместе с React Flow).
      lazy: async () => ({
        Component: (await import('./shell/DiagramsShell')).DiagramsShell,
      }),
      children: [
        {
          path: 'editor',
          lazy: async () => ({
            Component: (await import('./editor/pages/EditorPage')).EditorPage,
          }),
        },
        {
          path: 'editor/:diagramId',
          lazy: async () => ({
            Component: (await import('./editor/pages/EditorPage')).EditorPage,
          }),
        },
        {
          path: 'projects/:projectId/empty',
          lazy: async () => ({
            Component: (
              await import('./diagram-management/pages/EmptyProjectPage')
            ).EmptyProjectPage,
          }),
        },
        {
          path: ':diagramId',
          lazy: async () => ({
            Component: (
              await import('./diagram-management/pages/LegacyDiagramRedirect')
            ).LegacyDiagramRedirect,
          }),
        },
      ],
    },
  ],
};

export const publicDiagramRoute: RouteObject = {
  path: 'p',
  lazy: async () => ({
    Component: (await import('./shell/DiagramsShell')).DiagramsShell,
  }),
  children: [
    {
      path: ':publicId',
      lazy: async () => ({
        Component: (await import('./public-viewer/pages/PublicDiagramPage'))
          .PublicDiagramPage,
      }),
    },
  ],
};
