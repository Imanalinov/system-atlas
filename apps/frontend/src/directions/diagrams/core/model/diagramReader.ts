// Преобразует ответ backend в каноническую canvas-модель: для редактора и для публичного просмотра.

import type {
  DiagramDetail,
  PublicDiagramDetail,
} from '@/directions/diagrams/core/api/contracts';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
  EdgeColor,
  EditorDiagram,
  FrameColor,
  FrameLayout,
  ShapeKind,
  StickyColor,
} from '@/directions/diagrams/core/model/editor';
import {
  DEFAULT_FRAME_COLOR,
  DEFAULT_SHAPE_KIND,
  EDGE_COLOR_KEYS,
  FRAME_COLOR_KEYS,
  FRAME_DEFAULT_HEIGHT,
  FRAME_DEFAULT_WIDTH,
  SHAPE_KINDS,
  STICKY_COLOR_KEYS,
} from './diagramMetadata';
import {
  FRAME_LAYOUTS,
  toFlowBranches,
  toFrameLanes,
  toLayerOrder,
  toMarkerKind,
  toSide,
  toWaypoints,
} from './diagramMetadataParsers';
import {
  DEFAULT_MARKER_END,
  DEFAULT_MARKER_START,
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  kindToMarker,
} from './edgeMarkers';

// Восстанавливает ноду нужного типа: специфика каждого вида лежит в metadata.kind.
const toCanvasNode = (node: DiagramDetail['nodes'][number]): CanvasFlowNode => {
  const parentId =
    typeof node.metadata?.parentId === 'string'
      ? node.metadata.parentId
      : undefined;
  const parentProps = parentId ? { parentId, zIndex: 1 } : {};
  const locked = node.metadata?.locked === true;
  const layerProps = {
    hidden: node.metadata?.hidden === true,
    draggable: !locked,
    connectable: !locked,
  };
  const layerData = {
    layerOrder: toLayerOrder(node.metadata?.layerOrder),
    locked,
  };

  if (node.metadata?.kind === 'frame') {
    const color = node.metadata.color;
    const layout = FRAME_LAYOUTS.includes(node.metadata.layout as FrameLayout)
      ? (node.metadata.layout as FrameLayout)
      : 'free';
    const storedLanes = toFrameLanes(node.metadata.lanes);
    const lanes =
      storedLanes ??
      (layout !== 'free'
        ? [
            { id: `${node.id}:lane:1`, title: 'Lane 1', ratio: 0.5 },
            { id: `${node.id}:lane:2`, title: 'Lane 2', ratio: 0.5 },
          ]
        : undefined);
    return {
      id: node.id,
      type: 'frameNode',
      position: { x: node.positionX, y: node.positionY },
      ...layerProps,
      width:
        typeof node.metadata.width === 'number'
          ? node.metadata.width
          : FRAME_DEFAULT_WIDTH,
      height:
        typeof node.metadata.height === 'number'
          ? node.metadata.height
          : FRAME_DEFAULT_HEIGHT,
      data: {
        ...layerData,
        title: node.title,
        color: FRAME_COLOR_KEYS.includes(color as FrameColor)
          ? (color as FrameColor)
          : DEFAULT_FRAME_COLOR,
        layout,
        lanes,
      },
    };
  }

  // Текст-нода (kind='text') — отдельный nodeType; специфика лежит в metadata (#18 шаг 4).
  if (node.metadata?.kind === 'text') {
    const align = node.metadata?.align;
    return {
      id: node.id,
      type: 'textNode',
      position: { x: node.positionX, y: node.positionY },
      ...parentProps,
      ...layerProps,
      data: {
        ...layerData,
        text:
          typeof node.metadata?.text === 'string'
            ? node.metadata.text
            : node.title,
        fontSize:
          typeof node.metadata?.fontSize === 'number'
            ? node.metadata.fontSize
            : undefined,
        align:
          align === 'left' || align === 'center' || align === 'right'
            ? align
            : undefined,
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
      ...parentProps,
      ...layerProps,
      ...(typeof node.metadata?.width === 'number'
        ? { width: node.metadata.width }
        : {}),
      ...(typeof node.metadata?.height === 'number'
        ? { height: node.metadata.height }
        : {}),
      data: {
        ...layerData,
        text:
          typeof node.metadata?.text === 'string'
            ? node.metadata.text
            : node.title,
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
      ...parentProps,
      ...layerProps,
      ...(typeof node.metadata?.width === 'number'
        ? { width: node.metadata.width }
        : {}),
      ...(typeof node.metadata?.height === 'number'
        ? { height: node.metadata.height }
        : {}),
      data: {
        ...layerData,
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
    ...parentProps,
    ...layerProps,
    // Размеры ноды (если её ресайзили) восстанавливаются из metadata; иначе нода по контенту.
    ...(typeof node.metadata?.width === 'number'
      ? { width: node.metadata.width }
      : {}),
    ...(typeof node.metadata?.height === 'number'
      ? { height: node.metadata.height }
      : {}),
    data: {
      ...layerData,
      presetId: node.presetId ?? undefined,
      type: node.type,
      title: node.title,
      description: node.description ?? undefined,
      fields:
        (node.metadata?.fields as Record<string, unknown> | undefined) ??
        undefined,
    },
  };
};

const toCanvasEdge = (
  edge: DiagramDetail['edges'][number],
): CanvasFlowEdge => ({
  id: edge.id,
  type: 'labeled',
  source: edge.sourceNodeId,
  target: edge.targetNodeId,
  // Сторона привязки и маркеры восстанавливаются из metadata (старые связи берут дефолты).
  sourceHandle: toSide(edge.metadata?.sourceHandle, DEFAULT_SOURCE_SIDE),
  targetHandle: toSide(edge.metadata?.targetHandle, DEFAULT_TARGET_SIDE),
  markerStart: kindToMarker(
    toMarkerKind(edge.metadata?.markerStart, DEFAULT_MARKER_START),
  ),
  markerEnd: kindToMarker(
    toMarkerKind(edge.metadata?.markerEnd, DEFAULT_MARKER_END),
  ),
  hidden: edge.metadata?.hidden === true,
  data: {
    layerOrder: toLayerOrder(edge.metadata?.layerOrder),
    locked: edge.metadata?.locked === true,
    label: edge.label ?? undefined,
    labelPosition:
      typeof edge.metadata?.labelPosition === 'number'
        ? edge.metadata.labelPosition
        : undefined,
    // Авто-привязка концов: отсутствие ключей = фиксированные стороны (старые связи).
    sourceAuto: edge.metadata?.sourceAuto === true ? true : undefined,
    targetAuto: edge.metadata?.targetAuto === true ? true : undefined,
    waypoints: toWaypoints(edge.metadata?.waypoints),
    // Стиль линии: хранится только отличие от дефолта (пунктир, цвет из палитры).
    lineStyle: edge.metadata?.lineStyle === 'dashed' ? 'dashed' : undefined,
    color: EDGE_COLOR_KEYS.includes(edge.metadata?.color as EdgeColor)
      ? (edge.metadata?.color as EdgeColor)
      : undefined,
    flowOrder:
      typeof edge.metadata?.flowOrder === 'number'
        ? edge.metadata.flowOrder
        : undefined,
    flowTitle:
      typeof edge.metadata?.flowTitle === 'string'
        ? edge.metadata.flowTitle
        : undefined,
    flowDescription:
      typeof edge.metadata?.flowDescription === 'string'
        ? edge.metadata.flowDescription
        : undefined,
    flowQuestion:
      typeof edge.metadata?.flowQuestion === 'string'
        ? edge.metadata.flowQuestion
        : undefined,
    flowBranches: toFlowBranches(edge.metadata?.flowBranches),
  },
});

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
  publicShowTitle: detail.publicShowTitle,
  publicAllowPanZoom: detail.publicAllowPanZoom,
  viewCount: detail.viewCount,
  lastViewedAt: detail.lastViewedAt,
  nodes: detail.nodes.map(toCanvasNode).sort((left, right) => {
    // React Flow ожидает, что parent располагается в массиве раньше дочерних нод.
    if (left.type === 'frameNode' && right.type !== 'frameNode') return -1;
    if (right.type === 'frameNode' && left.type !== 'frameNode') return 1;
    return 0;
  }),
  edges: detail.edges.map(toCanvasEdge),
});

// Публичный ответ не содержит внутренних полей: дополняем их пустыми значениями и берём иконки пресетов.
export const fromPublicDetail = (detail: PublicDiagramDetail) => {
  const publicNodesById = new Map(detail.nodes.map((node) => [node.id, node]));
  const diagram = fromDetail({
    id: '',
    projectId: '',
    name: detail.name,
    publicationStatus: 'PUBLISHED',
    publicId: null,
    publishedAt: null,
    previewImage: null,
    publicShowTitle: detail.showTitle,
    publicAllowPanZoom: detail.allowPanZoom,
    viewCount: 0,
    lastViewedAt: null,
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
    publicShowTitle: detail.showTitle ?? true,
    publicAllowPanZoom: detail.allowPanZoom ?? true,
    nodes: diagram.nodes.map((node) => {
      const publicNode = publicNodesById.get(node.id);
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
