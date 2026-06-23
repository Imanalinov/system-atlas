// Отвечает за загрузку и сохранение диаграммы: backend через apiRequest + localStorage fallback + маппинг.

import { MarkerType } from '@xyflow/react';
import { apiRequest } from '@/shared/api/http';
import { ApiError } from '@/shared/api/errors';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
  DiagramDetail,
  EditorDiagram,
} from '../types/editor';

const STORAGE_PREFIX = 'system-atlas:diagram:';

const now = () => new Date().toISOString();

const makeId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

// Тело запроса полной замены контента диаграммы (соответствует backend UpdateDiagramDto).
type UpdateDiagramPayload = {
  name: string;
  nodes: Array<{
    id: string;
    presetId?: string;
    type: string;
    title: string;
    description?: string;
    positionX: number;
    positionY: number;
    metadata?: Record<string, unknown>;
  }>;
  edges: Array<{
    id: string;
    sourceNodeId: string;
    targetNodeId: string;
    label?: string;
    metadata?: Record<string, unknown>;
  }>;
  previewImage?: string;
};

// backend DiagramDetail -> React Flow модель диаграммы.
export const fromDetail = (detail: DiagramDetail): EditorDiagram => ({
  id: detail.id,
  projectId: detail.projectId,
  title: detail.name,
  previewImage: detail.previewImage ?? undefined,
  createdAt: detail.createdAt,
  updatedAt: detail.updatedAt,
  nodes: detail.nodes.map((node) => ({
    id: node.id,
    type: 'diagramNode',
    position: { x: node.positionX, y: node.positionY },
    data: {
      presetId: node.presetId ?? undefined,
      type: node.type,
      title: node.title,
      description: node.description ?? undefined,
      fields:
        (node.metadata?.fields as Record<string, unknown> | undefined) ?? undefined,
    },
  })) as CanvasFlowNode[],
  edges: detail.edges.map((edge) => ({
    id: edge.id,
    type: 'labeled',
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    markerEnd: { type: MarkerType.ArrowClosed },
    data: {
      label: edge.label ?? undefined,
      labelPosition:
        typeof edge.metadata?.labelPosition === 'number'
          ? edge.metadata.labelPosition
          : undefined,
    },
  })) as CanvasFlowEdge[],
});

// React Flow модель диаграммы -> тело запроса backend.
export const toUpdatePayload = (diagram: EditorDiagram): UpdateDiagramPayload => ({
  name: diagram.title,
  nodes: diagram.nodes.map((node) => ({
    id: node.id,
    presetId: node.data.presetId,
    type: node.data.type,
    title: node.data.title,
    description: node.data.description,
    positionX: node.position.x,
    positionY: node.position.y,
    metadata:
      node.data.fields && Object.keys(node.data.fields).length > 0
        ? { fields: node.data.fields }
        : undefined,
  })),
  edges: diagram.edges.map((edge) => ({
    id: edge.id,
    sourceNodeId: edge.source,
    targetNodeId: edge.target,
    label: edge.data?.label,
    metadata:
      typeof edge.data?.labelPosition === 'number'
        ? { labelPosition: edge.data.labelPosition }
        : undefined,
  })),
  previewImage: diagram.previewImage ?? undefined,
});

const saveLocal = (diagram: EditorDiagram): EditorDiagram => {
  const id = diagram.id ?? makeId('diagram');
  const saved: EditorDiagram = {
    ...diagram,
    id,
    createdAt: diagram.createdAt ?? now(),
    updatedAt: now(),
  };

  localStorage.setItem(`${STORAGE_PREFIX}${id}`, JSON.stringify(saved));
  return saved;
};

export async function getDiagram(id: string): Promise<EditorDiagram> {
  try {
    const detail = await apiRequest<DiagramDetail>(`/diagrams/${id}`);
    return fromDetail(detail);
  } catch {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (!raw) {
      throw new Error('Diagram not found');
    }
    return JSON.parse(raw) as EditorDiagram;
  }
}

export async function saveDiagram(diagram: EditorDiagram): Promise<EditorDiagram> {
  // На backend сохраняем только существующую диаграмму: создание нового требует projectId.
  if (diagram.id) {
    try {
      const detail = await apiRequest<DiagramDetail>(`/diagrams/${diagram.id}`, {
        method: 'PUT',
        body: toUpdatePayload(diagram),
      });
      return fromDetail(detail);
    } catch (error) {
      // Ошибку backend (валидация, доступ) показываем пользователю; в localStorage уходим только при сетевом сбое.
      if (error instanceof ApiError) {
        throw error;
      }
      return saveLocal(diagram);
    }
  }

  return saveLocal(diagram);
}
