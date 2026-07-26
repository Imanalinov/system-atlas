// Выполняет REST-команды публикации приватной диаграммы.

import { apiRequest } from '@/shared/api/http';
import type {
  DiagramPublication,
  PublishedDiagram,
  UpdatePublicationSettings,
} from '@/directions/diagrams/core/api/contracts';

export type { PublishedDiagram } from '@/directions/diagrams/core/api/contracts';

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
  settings: UpdatePublicationSettings,
) =>
  apiRequest<DiagramPublication>(`/diagrams/${diagramId}/publication`, {
    method: 'PATCH',
    body: settings,
  });

export const getWorkspacePublishedDiagrams = (workspaceId: string) =>
  apiRequest<PublishedDiagram[]>(
    `/workspaces/${workspaceId}/published-diagrams`,
  );
