// Преобразует каноническую canvas-модель в тело запроса сохранения.

import type { UpdateDiagramPayload } from '@/directions/diagrams/core/api/contracts';
import type {
  CanvasBlockNode,
  CanvasFlowEdge,
  CanvasFlowNode,
  EditorDiagram,
} from '@/directions/diagrams/core/model/editor';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_DEFAULT_HEIGHT,
  FRAME_DEFAULT_WIDTH,
} from './diagramMetadata';
import { toSide } from './diagramMetadataParsers';
import {
  DEFAULT_SOURCE_SIDE,
  DEFAULT_TARGET_SIDE,
  markerToKind,
} from './edgeMarkers';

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
