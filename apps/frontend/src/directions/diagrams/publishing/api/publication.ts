// Выполняет REST-команды публикации приватной диаграммы.

import { apiRequest } from '@/shared/api/http';
import type { DiagramPublication } from '@/directions/diagrams/core/model/editor';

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
