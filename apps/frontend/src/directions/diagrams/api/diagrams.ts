// Отвечает за загрузку и сохранение payment-диаграммы: backend через apiRequest + localStorage fallback.

import { MarkerType } from '@xyflow/react';
import { apiRequest } from '@/shared/api/http';
import type { DiagramDetail } from '../types/editor';
import type { Diagram, PaymentEdge, PaymentNode, PaymentNodeKind } from '../types/payment';

const STORAGE_PREFIX = 'system-atlas:diagram:';

const now = () => new Date().toISOString();

const makeId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

// Тело запроса полной замены контента диаграммы (соответствует backend UpdateDiagramDto).
type UpdateDiagramPayload = {
  name: string;
  nodes: Array<{
    id: string;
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
};

// backend DiagramDetail -> React Flow payment-диаграмма.
const fromApi = (detail: DiagramDetail): Diagram => ({
  id: detail.id,
  title: detail.name,
  createdAt: detail.createdAt,
  updatedAt: detail.updatedAt,
  nodes: detail.nodes.map((node) => ({
    id: node.id,
    type: 'paymentNode',
    position: { x: node.positionX, y: node.positionY },
    data: {
      kind: node.type as PaymentNodeKind,
      label: node.title,
      note: node.description ?? undefined,
    },
  })) as PaymentNode[],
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
  })) as PaymentEdge[],
});

// React Flow payment-диаграмма -> тело запроса backend.
const toUpdatePayload = (diagram: Diagram): UpdateDiagramPayload => ({
  name: diagram.title,
  nodes: diagram.nodes.map((node) => ({
    id: node.id,
    type: node.data.kind,
    title: node.data.label,
    description: node.data.note,
    positionX: node.position.x,
    positionY: node.position.y,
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
});

const saveLocal = (diagram: Diagram): Diagram => {
  const id = diagram.id ?? makeId('diagram');
  const saved: Diagram = {
    ...diagram,
    id,
    createdAt: diagram.createdAt ?? now(),
    updatedAt: now(),
  };

  localStorage.setItem(`${STORAGE_PREFIX}${id}`, JSON.stringify(saved));
  return saved;
};

export async function getDiagram(id: string): Promise<Diagram> {
  try {
    const detail = await apiRequest<DiagramDetail>(`/diagrams/${id}`);
    return fromApi(detail);
  } catch {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (!raw) {
      throw new Error('Diagram not found');
    }
    return JSON.parse(raw) as Diagram;
  }
}

export async function saveDiagram(diagram: Diagram): Promise<Diagram> {
  // На backend сохраняем только существующую диаграмму: создание нового требует projectId.
  if (diagram.id) {
    try {
      const detail = await apiRequest<DiagramDetail>(`/diagrams/${diagram.id}`, {
        method: 'PUT',
        body: toUpdatePayload(diagram),
      });
      return fromApi(detail);
    } catch {
      return saveLocal(diagram);
    }
  }

  return saveLocal(diagram);
}
