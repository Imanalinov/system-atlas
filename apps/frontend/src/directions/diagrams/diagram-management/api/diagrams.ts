// Выполняет REST-запросы управления диаграммами внутри diagram-проекта.

import { apiRequest } from '@/shared/api/http';
import type { DiagramProjectCardSummary } from '../../core/api/contracts';
import type { CreateDiagramPayload, DiagramSummary } from '../model/types';

export const createDiagram = (
  projectId: string,
  payload: CreateDiagramPayload,
) =>
  apiRequest<DiagramSummary>(`/projects/${projectId}/diagrams`, {
    method: 'POST',
    body: payload,
  });

export const getDiagrams = (projectId: string) =>
  apiRequest<DiagramSummary[]>(`/projects/${projectId}/diagrams`);

export const getDiagramProjectCardSummaries = (workspaceId: string) =>
  apiRequest<DiagramProjectCardSummary[]>(
    `/workspaces/${workspaceId}/diagram-project-card-summaries`,
  );

export const renameDiagram = (diagramId: string, name: string) =>
  apiRequest<DiagramSummary>(`/diagrams/${diagramId}`, {
    method: 'PATCH',
    body: { name },
  });

export const deleteDiagram = (diagramId: string) =>
  apiRequest<void>(`/diagrams/${diagramId}`, {
    method: 'DELETE',
  });
