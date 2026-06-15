// Отвечает за маршруты направления diagrams.

import type { RouteObject } from 'react-router-dom';
import { EditorPage } from './pages/EditorPage';
import { PublicDiagramPage } from './pages/PublicDiagramPage';
import { DiagramPage } from './pages/DiagramPage';

// Публичные маршруты без app layout и без auth guard.
export const diagramsPublicRoutes: RouteObject[] = [
  { path: 'editor', element: <EditorPage /> },
  { path: 'editor/:diagramId', element: <EditorPage /> },
  { path: 'd/:publicId', element: <PublicDiagramPage /> },
];

// Маршруты diagrams внутри app layout (sidebar + auth guard).
export const diagramsAppRoutes: RouteObject[] = [
  { path: 'diagrams/:diagramId', element: <DiagramPage /> },
];
