// Отвечает за маршруты направления diagrams под префиксом /diagrams.

import { ReactFlowProvider } from '@xyflow/react';
import { Outlet, type RouteObject } from 'react-router-dom';
import { RequireAuth } from '@/modules/auth/RequireAuth';
import { EditorPage } from './pages/EditorPage';
import { DiagramPage } from './pages/DiagramPage';

// Layout направления — собственный ReactFlowProvider; сайдбар main не используется.
export const diagramsRoutes: RouteObject = {
  path: 'diagrams',
  element: (
    <ReactFlowProvider>
      <Outlet />
    </ReactFlowProvider>
  ),
  children: [
    { path: 'editor', element: <EditorPage /> },
    { path: 'editor/:diagramId', element: <EditorPage /> },
    {
      path: ':diagramId',
      element: (
        <RequireAuth>
          <DiagramPage />
        </RequireAuth>
      ),
    },
  ],
};
