// Преобразует backend DTO диаграммы в каноническую canvas-модель и обратно.

import type {
  CanvasBlockNode,
  CanvasEdgePoint,
  CanvasFlowBranch,
  CanvasFlowEdge,
  CanvasFlowNode,
  CanvasFrameLane,
  EdgeColor,
  EditorDiagram,
  ShapeKind,
  StickyColor,
  FrameColor,
  FrameLayout,
} from '@/directions/diagrams/core/model/editor';
import type {
  DiagramDetail,
  PublicDiagramDetail,
  UpdateDiagramPayload,
} from '@/directions/diagrams/core/api/contracts';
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
} from './edgeMarkers';

export type { UpdateDiagramPayload } from '@/directions/diagrams/core/api/contracts';

// Валидирует значение стороны привязки из metadata (с фолбэком на дефолт).
const toSide = (value: unknown, fallback: EdgeSide): EdgeSide =>
  EDGE_SIDES.includes(value as EdgeSide) ? (value as EdgeSide) : fallback;

// Валидирует токен маркера из metadata (с фолбэком на дефолт).
const toMarkerKind = (
  value: unknown,
  fallback: EdgeMarkerKind,
): EdgeMarkerKind =>
  EDGE_MARKER_KINDS.includes(value as EdgeMarkerKind)
    ? (value as EdgeMarkerKind)
    : fallback;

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

const FRAME_LAYOUTS: FrameLayout[] = ['free', 'horizontal', 'vertical'];

const toLayerOrder = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

// Развилка хранит только человекочитаемые подписи и ссылки на стабильные edge ids.
const toFlowBranches = (value: unknown): CanvasFlowBranch[] | undefined => {
  if (!Array.isArray(value)) return undefined;

  const seenIds = new Set<string>();
  const branches = value
    .filter(
      (branch): branch is Record<string, unknown> =>
        Boolean(branch) && typeof branch === 'object' && !Array.isArray(branch),
    )
    .filter((branch) => {
      const id = branch.id;
      if (
        typeof id !== 'string' ||
        seenIds.has(id) ||
        typeof branch.label !== 'string' ||
        typeof branch.targetEdgeId !== 'string'
      ) {
        return false;
      }
      seenIds.add(id);
      return true;
    })
    .map((branch) => ({
      id: branch.id as string,
      label: (branch.label as string).trim(),
      targetEdgeId: branch.targetEdgeId as string,
    }));

  return branches.length >= 2 ? branches : undefined;
};

const toFrameLanes = (value: unknown): CanvasFrameLane[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const lanes = value
    .filter(
      (lane): lane is CanvasFrameLane =>
        Boolean(lane) &&
        typeof (lane as CanvasFrameLane).id === 'string' &&
        typeof (lane as CanvasFrameLane).title === 'string' &&
        typeof (lane as CanvasFrameLane).ratio === 'number' &&
        Number.isFinite((lane as CanvasFrameLane).ratio) &&
        (lane as CanvasFrameLane).ratio > 0,
    )
    .map((lane) => ({
      id: lane.id,
      title: lane.title,
      ratio: lane.ratio,
    }));
  if (lanes.length < 2) return undefined;
  const total = lanes.reduce((sum, lane) => sum + lane.ratio, 0);
  return lanes.map((lane) => ({ ...lane, ratio: lane.ratio / total }));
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
  publicShowTitle: detail.publicShowTitle,
  publicAllowPanZoom: detail.publicAllowPanZoom,
  viewCount: detail.viewCount,
  lastViewedAt: detail.lastViewedAt,
  nodes: detail.nodes
    .map((node) => {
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
        const layout = FRAME_LAYOUTS.includes(
          node.metadata.layout as FrameLayout,
        )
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
    })
    .sort((left, right) => {
      // React Flow ожидает, что parent располагается в массиве раньше дочерних нод.
      if (left.type === 'frameNode' && right.type !== 'frameNode') return -1;
      if (right.type === 'frameNode' && left.type !== 'frameNode') return 1;
      return 0;
    }) as CanvasFlowNode[],
  edges: detail.edges.map((edge) => ({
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
  })) as CanvasFlowEdge[],
});

// Собирает metadata связи: визуальные атрибуты и необязательный шаг progressive flow.
const buildEdgeMetadata = (
  edge: CanvasFlowEdge,
): Record<string, unknown> | undefined => {
  const metadata: Record<string, unknown> = {};
  if (typeof edge.data?.layerOrder === 'number') {
    metadata.layerOrder = edge.data.layerOrder;
  }
  if (edge.hidden) metadata.hidden = true;
  if (edge.data?.locked) metadata.locked = true;
  if (typeof edge.data?.labelPosition === 'number') {
    metadata.labelPosition = edge.data.labelPosition;
  }
  if (edge.data?.waypoints && edge.data.waypoints.length > 0) {
    metadata.waypoints = edge.data.waypoints;
  }
  if (typeof edge.data?.flowOrder === 'number') {
    metadata.flowOrder = edge.data.flowOrder;
    metadata.flowTitle =
      edge.data.flowTitle?.trim() || edge.data.label?.trim() || 'Step';
    if (edge.data.flowDescription?.trim()) {
      metadata.flowDescription = edge.data.flowDescription.trim();
    }
    // Незаконченная развилка (пустой вопрос или подпись) сохраняется как черновик: автор
    // вернётся к ней после перезагрузки, а playback сам пропускает варианты без подписи.
    const flowBranches = edge.data.flowBranches;
    if (flowBranches && flowBranches.length >= 2) {
      const flowQuestion = edge.data.flowQuestion?.trim();
      if (flowQuestion) metadata.flowQuestion = flowQuestion;
      metadata.flowBranches = flowBranches.map((branch) => ({
        id: branch.id,
        label: branch.label.trim(),
        targetEdgeId: branch.targetEdgeId,
      }));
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
const buildNodeMetadata = (
  node: CanvasBlockNode,
): Record<string, unknown> | undefined => {
  const metadata: Record<string, unknown> = {};
  if (typeof node.data.layerOrder === 'number') {
    metadata.layerOrder = node.data.layerOrder;
  }
  if (node.hidden) metadata.hidden = true;
  if (node.data.locked) metadata.locked = true;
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
  if (node.parentId) {
    metadata.parentId = node.parentId;
  }
  return Object.keys(metadata).length > 0 ? metadata : undefined;
};

// Маппит одну ноду в тело запроса: текст-нода хранит специфику в metadata (kind='text').
const toNodePayload = (
  node: CanvasFlowNode,
): UpdateDiagramPayload['nodes'][number] => {
  const layerMetadata = {
    ...(typeof node.data.layerOrder === 'number'
      ? { layerOrder: node.data.layerOrder }
      : {}),
    ...(node.hidden ? { hidden: true } : {}),
    ...(node.data.locked ? { locked: true } : {}),
  };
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
        ...layerMetadata,
        kind: 'text',
        text,
        ...(typeof node.data.fontSize === 'number'
          ? { fontSize: node.data.fontSize }
          : {}),
        ...(node.data.align ? { align: node.data.align } : {}),
        ...(node.parentId ? { parentId: node.parentId } : {}),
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
        ...layerMetadata,
        kind: 'sticky',
        text,
        ...(node.data.color ? { color: node.data.color } : {}),
        // Размер стикера после ресайза (как у блока) — только при явном node.width/height.
        ...(typeof node.width === 'number' ? { width: node.width } : {}),
        ...(typeof node.height === 'number' ? { height: node.height } : {}),
        ...(node.parentId ? { parentId: node.parentId } : {}),
      },
    };
  }

  if (node.type === 'frameNode') {
    return {
      id: node.id,
      type: 'frame',
      title: node.data.title.trim().slice(0, 200) || 'Frame',
      positionX: node.position.x,
      positionY: node.position.y,
      metadata: {
        ...layerMetadata,
        kind: 'frame',
        color: node.data.color ?? DEFAULT_FRAME_COLOR,
        layout: node.data.layout ?? 'free',
        ...(node.data.lanes && node.data.lanes.length >= 2
          ? { lanes: node.data.lanes }
          : {}),
        width: node.width ?? FRAME_DEFAULT_WIDTH,
        height: node.height ?? FRAME_DEFAULT_HEIGHT,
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
        ...layerMetadata,
        kind: 'shape',
        shape: node.data.shape,
        ...(node.data.color ? { color: node.data.color } : {}),
        ...(typeof node.width === 'number' ? { width: node.width } : {}),
        ...(typeof node.height === 'number' ? { height: node.height } : {}),
        ...(node.parentId ? { parentId: node.parentId } : {}),
      },
    };
  }

  return {
    id: node.id,
    presetId: node.data.presetId,
    type: node.data.type,
    // Backend требует непустое имя; очищенное поле не должно останавливать автосохранение.
    title: node.data.title.trim() || 'Block',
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
  // Пустой заголовок не отправляем: на сервере остаётся прежнее имя.
  name: diagram.title.trim() || undefined,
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
