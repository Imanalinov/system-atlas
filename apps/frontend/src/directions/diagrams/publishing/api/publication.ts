// Выполняет REST-команды публикации приватной диаграммы.

import { apiRequest } from '@/shared/api/http';
import type { DiagramPublication } from '@/directions/diagrams/core/model/editor';

export type PublishedDiagram = DiagramPublication & {
  id: string;
  projectId: string;
  name: string;
  projectName: string;
};

export const publishDiagram = (diagramId: string) =>
  apiRequest<DiagramPublication>(`/diagrams/${diagramId}/publication`, {
    method: 'POST',
  });

export const rotateDiagramPublicId = (diagramId: string) =>
  apiRequest<DiagramPublication>(`/diagrams/${diagramId}/publication/rotate`, {
    method: 'POST',
  });

export const unpublishDiagram = (diagramId: string) =>
  apiRequest<DiagramPublication>(`/diagrams/${diagramId}/publication`, {
    method: 'DELETE',
  });

export const updateDiagramPublicationSettings = (
  diagramId: string,
  settings: { showTitle?: boolean; allowPanZoom?: boolean },
) =>
  apiRequest<DiagramPublication>(`/diagrams/${diagramId}/publication`, {
    method: 'PATCH',
    body: settings,
  });

export const getWorkspacePublishedDiagrams = (workspaceId: string) =>
  apiRequest<PublishedDiagram[]>(
    `/workspaces/${workspaceId}/published-diagrams`,
  );
