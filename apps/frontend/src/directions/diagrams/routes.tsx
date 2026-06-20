// Отвечает за маршруты направления diagrams под префиксом /diagrams.

import { ReactFlowProvider } from '@xyflow/react';
import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { EditorPage } from './pages/EditorPage';
import { LegacyDiagramRedirect } from './pages/LegacyDiagramRedirect';

// Layout направления — собственный ReactFlowProvider; сайдбар main не используется.
export const diagramsRoutes: RouteObject = {
  path: 'diagrams',
  element: (
    <RequireAuth>
      <ReactFlowProvider>
        <Outlet />
      </ReactFlowProvider>
    </RequireAuth>
  ),
  children: [
    { path: 'editor', element: <EditorPage /> },
    { path: 'editor/:diagramId', element: <EditorPage /> },
    { path: ':diagramId', element: <LegacyDiagramRedirect /> },
  ],
};
