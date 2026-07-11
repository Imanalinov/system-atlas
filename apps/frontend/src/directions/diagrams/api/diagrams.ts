// Отвечает за загрузку, сохранение и маппинг серверных диаграмм без локального persistence.

import { apiRequest } from '@/shared/api/http';
import type {
  CanvasBlockNode,
  CanvasEdgePoint,
  CanvasFlowEdge,
  CanvasFlowNode,
  DiagramDetail,
  DiagramPublication,
  EdgeColor,
  EditorDiagram,
  PublicDiagramDetail,
  ShapeKind,
  StickyColor,
} from '../types/editor';
import { STICKY_COLOR_KEYS } from '../presets/stickyColors';
import { EDGE_COLOR_KEYS } from '../presets/edgeColors';
import { DEFAULT_SHAPE_KIND, SHAPE_KINDS } from '../presets/shapes';
import {
  DEFAULT_MARKER_END,
  DEFAULT_MARKER_START,
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  EDGE_MARKER_KINDS,
  EDGE_SIDES,
  kindToMarker,
  markerToKind,
  type EdgeMarkerKind,
  type EdgeSide,
} from '../utils/edgeMarkers';

const LEGACY_STORAGE_PREFIX = 'system-atlas:diagram:';

// Удаляет чувствительные локальные копии, оставшиеся от прежнего offline-fallback.
if (typeof localStorage !== 'undefined') {
  for (let index = localStorage.length - 1; index >= 0; index -= 1) {
    const key = localStorage.key(index);
    if (key?.startsWith(LEGACY_STORAGE_PREFIX)) {
      localStorage.removeItem(key);
    }
  }
}

// Тело запроса полной замены контента диаграммы (соответствует backend UpdateDiagramDto).
type UpdateDiagramPayload = {
  name: string;
  // Optimistic lock: updatedAt диаграммы на момент загрузки; при расхождении backend вернёт 409.
  expectedUpdatedAt: string;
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

// Валидирует значение стороны привязки из metadata (с фолбэком на дефолт).
const toSide = (value: unknown, fallback: EdgeSide): EdgeSide =>
  EDGE_SIDES.includes(value as EdgeSide) ? (value as EdgeSide) : fallback;

// Валидирует токен маркера из metadata (с фолбэком на дефолт).
const toMarkerKind = (value: unknown, fallback: EdgeMarkerKind): EdgeMarkerKind =>
  EDGE_MARKER_KINDS.includes(value as EdgeMarkerKind) ? (value as EdgeMarkerKind) : fallback;

// Валидирует точки перегиба связи из metadata: массив { x: number, y: number }.
const toWaypoints = (value: unknown): CanvasEdgePoint[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const points = value
    .filter(
      (point): point is CanvasEdgePoint =>
        Boolean(point) &&
        typeof (point as CanvasEdgePoint).x === 'number' &&
        typeof (point as CanvasEdgePoint).y === 'number',
    )
    .map((point) => ({ x: point.x, y: point.y }));
  return points.length > 0 ? points : undefined;
};

// backend DiagramDetail -> React Flow модель диаграммы.
export const fromDetail = (detail: DiagramDetail): EditorDiagram => ({
  id: detail.id,
  projectId: detail.projectId,
  title: detail.name,
  previewImage: detail.previewImage ?? undefined,
  createdAt: detail.createdAt,
  updatedAt: detail.updatedAt,
  publicationStatus: detail.publicationStatus,
  publicId: detail.publicId,
  publishedAt: detail.publishedAt,
  nodes: detail.nodes.map((node) => {
    // Текст-нода (kind='text') — отдельный nodeType; специфика лежит в metadata (#18 шаг 4).
    if (node.metadata?.kind === 'text') {
      const align = node.metadata?.align;
      return {
        id: node.id,
        type: 'textNode',
        position: { x: node.positionX, y: node.positionY },
        data: {
          text: typeof node.metadata?.text === 'string' ? node.metadata.text : node.title,
          fontSize:
            typeof node.metadata?.fontSize === 'number' ? node.metadata.fontSize : undefined,
          align: align === 'left' || align === 'center' || align === 'right' ? align : undefined,
        },
      };
    }

    // Стикер (kind='sticky') — отдельный nodeType с цветом и размером (#18 шаг 5).
    if (node.metadata?.kind === 'sticky') {
      const color = node.metadata?.color;
      return {
        id: node.id,
        type: 'stickyNode',
        position: { x: node.positionX, y: node.positionY },
        ...(typeof node.metadata?.width === 'number' ? { width: node.metadata.width } : {}),
        ...(typeof node.metadata?.height === 'number' ? { height: node.metadata.height } : {}),
        data: {
          text: typeof node.metadata?.text === 'string' ? node.metadata.text : node.title,
          color: STICKY_COLOR_KEYS.includes(color as StickyColor)
            ? (color as StickyColor)
            : undefined,
        },
      };
    }

    // Фигура (kind='shape') — отдельный nodeType с типом фигуры, цветом и размером (#18 шаг 6).
    if (node.metadata?.kind === 'shape') {
      const shape = node.metadata?.shape;
      const color = node.metadata?.color;
      return {
        id: node.id,
        type: 'shapeNode',
        position: { x: node.positionX, y: node.positionY },
        ...(typeof node.metadata?.width === 'number' ? { width: node.metadata.width } : {}),
        ...(typeof node.metadata?.height === 'number' ? { height: node.metadata.height } : {}),
        data: {
          shape: SHAPE_KINDS.includes(shape as ShapeKind)
            ? (shape as ShapeKind)
            : DEFAULT_SHAPE_KIND,
          color: STICKY_COLOR_KEYS.includes(color as StickyColor)
            ? (color as StickyColor)
            : undefined,
        },
      };
    }

    return {
      id: node.id,
      type: 'diagramNode',
      position: { x: node.positionX, y: node.positionY },
      // Размеры ноды (если её ресайзили) восстанавливаются из metadata; иначе нода по контенту.
      ...(typeof node.metadata?.width === 'number' ? { width: node.metadata.width } : {}),
      ...(typeof node.metadata?.height === 'number' ? { height: node.metadata.height } : {}),
      data: {
        presetId: node.presetId ?? undefined,
        type: node.type,
        title: node.title,
        description: node.description ?? undefined,
        fields: (node.metadata?.fields as Record<string, unknown> | undefined) ?? undefined,
      },
    };
  }) as CanvasFlowNode[],
  edges: detail.edges.map((edge) => ({
    id: edge.id,
    type: 'labeled',
    source: edge.sourceNodeId,
    target: edge.targetNodeId,
    // Сторона привязки и маркеры восстанавливаются из metadata (старые связи берут дефолты).
    sourceHandle: toSide(edge.metadata?.sourceHandle, DEFAULT_SOURCE_SIDE),
    targetHandle: toSide(edge.metadata?.targetHandle, DEFAULT_TARGET_SIDE),
    markerStart: kindToMarker(toMarkerKind(edge.metadata?.markerStart, DEFAULT_MARKER_START)),
    markerEnd: kindToMarker(toMarkerKind(edge.metadata?.markerEnd, DEFAULT_MARKER_END)),
    data: {
      label: edge.label ?? undefined,
      labelPosition:
        typeof edge.metadata?.labelPosition === 'number' ? edge.metadata.labelPosition : undefined,
      // Авто-привязка концов: отсутствие ключей = фиксированные стороны (старые связи).
      sourceAuto: edge.metadata?.sourceAuto === true ? true : undefined,
      targetAuto: edge.metadata?.targetAuto === true ? true : undefined,
      waypoints: toWaypoints(edge.metadata?.waypoints),
      // Стиль линии: хранится только отличие от дефолта (пунктир, цвет из палитры).
      lineStyle: edge.metadata?.lineStyle === 'dashed' ? 'dashed' : undefined,
      color: EDGE_COLOR_KEYS.includes(edge.metadata?.color as EdgeColor)
        ? (edge.metadata?.color as EdgeColor)
        : undefined,
      flowOrder: typeof edge.metadata?.flowOrder === 'number' ? edge.metadata.flowOrder : undefined,
      flowTitle: typeof edge.metadata?.flowTitle === 'string' ? edge.metadata.flowTitle : undefined,
      flowDescription:
        typeof edge.metadata?.flowDescription === 'string'
          ? edge.metadata.flowDescription
          : undefined,
    },
  })) as CanvasFlowEdge[],
});

// Собирает metadata связи: визуальные атрибуты и необязательный шаг progressive flow.
const buildEdgeMetadata = (edge: CanvasFlowEdge): Record<string, unknown> | undefined => {
  const metadata: Record<string, unknown> = {};
  if (typeof edge.data?.labelPosition === 'number') {
    metadata.labelPosition = edge.data.labelPosition;
  }
  if (edge.data?.waypoints && edge.data.waypoints.length > 0) {
    metadata.waypoints = edge.data.waypoints;
  }
  if (typeof edge.data?.flowOrder === 'number') {
    metadata.flowOrder = edge.data.flowOrder;
    metadata.flowTitle = edge.data.flowTitle?.trim() || edge.data.label?.trim() || 'Step';
    if (edge.data.flowDescription?.trim()) {
      metadata.flowDescription = edge.data.flowDescription.trim();
    }
  }
  metadata.sourceHandle = toSide(edge.sourceHandle, DEFAULT_SOURCE_SIDE);
  metadata.targetHandle = toSide(edge.targetHandle, DEFAULT_TARGET_SIDE);
  metadata.markerStart = markerToKind(edge.markerStart);
  metadata.markerEnd = markerToKind(edge.markerEnd);
  // Auto-флаги пишем только включёнными: отсутствие ключа = фиксированная сторона.
  if (edge.data?.sourceAuto) {
    metadata.sourceAuto = true;
  }
  if (edge.data?.targetAuto) {
    metadata.targetAuto = true;
  }
  // Стиль линии пишем только при отличии от дефолта.
  if (edge.data?.lineStyle === 'dashed') {
    metadata.lineStyle = 'dashed';
  }
  if (edge.data?.color) {
    metadata.color = edge.data.color;
  }
  return Object.keys(metadata).length > 0 ? metadata : undefined;
};

// Собирает metadata блок-ноды: кастомные поля и размеры после ресайза (undefined, если пусто).
const buildNodeMetadata = (node: CanvasBlockNode): Record<string, unknown> | undefined => {
  const metadata: Record<string, unknown> = {};
  if (node.data.fields && Object.keys(node.data.fields).length > 0) {
    metadata.fields = node.data.fields;
  }
  // Сохраняем только явный размер после ресайза (node.width/height), не measured-габариты,
  // иначе зафиксируем размер и блок перестанет расти под контент.
  if (typeof node.width === 'number') {
    metadata.width = node.width;
  }
  if (typeof node.height === 'number') {
    metadata.height = node.height;
  }
  return Object.keys(metadata).length > 0 ? metadata : undefined;
};

// Маппит одну ноду в тело запроса: текст-нода хранит специфику в metadata (kind='text').
const toNodePayload = (node: CanvasFlowNode): UpdateDiagramPayload['nodes'][number] => {
  if (node.type === 'textNode') {
    const text = node.data.text ?? '';
    return {
      id: node.id,
      // title ограничен 200 на backend; полный текст без лимита лежит в metadata.text.
      type: 'text',
      title: text.trim().slice(0, 200) || 'Text',
      positionX: node.position.x,
      positionY: node.position.y,
      metadata: {
        kind: 'text',
        text,
        ...(typeof node.data.fontSize === 'number' ? { fontSize: node.data.fontSize } : {}),
        ...(node.data.align ? { align: node.data.align } : {}),
      },
    };
  }

  if (node.type === 'stickyNode') {
    const text = node.data.text ?? '';
    return {
      id: node.id,
      type: 'sticky',
      title: text.trim().slice(0, 200) || 'Sticky',
      positionX: node.position.x,
      positionY: node.position.y,
      metadata: {
        kind: 'sticky',
        text,
        ...(node.data.color ? { color: node.data.color } : {}),
        // Размер стикера после ресайза (как у блока) — только при явном node.width/height.
        ...(typeof node.width === 'number' ? { width: node.width } : {}),
        ...(typeof node.height === 'number' ? { height: node.height } : {}),
      },
    };
  }

  if (node.type === 'shapeNode') {
    return {
      id: node.id,
      // title для фигуры — её тип (служебный ярлык для читаемости в БД); канон — metadata.
      type: 'shape',
      title: node.data.shape,
      positionX: node.position.x,
      positionY: node.position.y,
      metadata: {
        kind: 'shape',
        shape: node.data.shape,
        ...(node.data.color ? { color: node.data.color } : {}),
        ...(typeof node.width === 'number' ? { width: node.width } : {}),
        ...(typeof node.height === 'number' ? { height: node.height } : {}),
      },
    };
  }

  return {
    id: node.id,
    presetId: node.data.presetId,
    type: node.data.type,
    title: node.data.title,
    description: node.data.description,
    positionX: node.position.x,
    positionY: node.position.y,
    metadata: buildNodeMetadata(node),
  };
};

// React Flow модель диаграммы -> тело запроса backend.
export const toUpdatePayload = (
  diagram: EditorDiagram & { updatedAt: string },
): UpdateDiagramPayload => ({
  name: diagram.title,
  expectedUpdatedAt: diagram.updatedAt,
  nodes: diagram.nodes.map(toNodePayload),
  edges: diagram.edges.map((edge) => ({
    id: edge.id,
    sourceNodeId: edge.source,
    targetNodeId: edge.target,
    label: edge.data?.label,
    metadata: buildEdgeMetadata(edge),
  })),
  previewImage: diagram.previewImage ?? undefined,
});

export async function getDiagram(id: string): Promise<EditorDiagram> {
  const detail = await apiRequest<DiagramDetail>(`/diagrams/${id}`);
  return fromDetail(detail);
}

export async function saveDiagram(
  diagram: EditorDiagram & { id: string; updatedAt: string },
): Promise<EditorDiagram> {
  const detail = await apiRequest<DiagramDetail>(`/diagrams/${diagram.id}`, {
    method: 'PUT',
    body: toUpdatePayload(diagram),
  });
  return fromDetail(detail);
}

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

export const getPublishedDiagram = (publicId: string) =>
  apiRequest<PublicDiagramDetail>(`/public/diagrams/${encodeURIComponent(publicId)}`, {
    skipAuth: true,
  });

export const fromPublicDetail = (detail: PublicDiagramDetail) => {
  const diagram = fromDetail({
    id: '',
    projectId: '',
    name: detail.name,
    publicationStatus: 'PUBLISHED',
    createdAt: '',
    updatedAt: '',
    nodes: detail.nodes.map((node) => ({
      ...node,
      diagramId: '',
      createdAt: '',
      updatedAt: '',
    })),
    edges: detail.edges.map((edge) => ({
      ...edge,
      diagramId: '',
      createdAt: '',
      updatedAt: '',
    })),
  });

  return {
    ...diagram,
    nodes: diagram.nodes.map((node, index) => {
      const publicNode = detail.nodes[index];
      return node.type === 'diagramNode'
        ? {
            ...node,
            data: {
              ...node.data,
              presetIcon: publicNode?.presetIcon ?? undefined,
              presetAccent: publicNode?.presetAccent ?? undefined,
            },
          }
        : node;
    }),
  };
};
