// Отвечает за маршруты модуля core внутри app layout.

import type { RouteObject } from 'react-router-dom';
import { WorkspaceProjectsPage } from './pages/WorkspaceProjectsPage';
import { WorkspaceInvitationsPage } from './pages/WorkspaceInvitationsPage';
import { ProjectDiagramsPage } from './pages/ProjectDiagramsPage';
import { AcceptInvitationPage } from './pages/AcceptInvitationPage';

// Маршруты core внутри app layout (sidebar + auth guard).
export const coreLayoutRoutes: RouteObject[] = [
  { path: 'workspaces/:workspaceId/projects', element: <WorkspaceProjectsPage /> },
  { path: 'workspaces/:workspaceId/settings/invitations', element: <WorkspaceInvitationsPage /> },
  { path: 'projects/:projectId/diagrams', element: <ProjectDiagramsPage /> },
  { path: 'invitations/accept', element: <AcceptInvitationPage /> },
];
