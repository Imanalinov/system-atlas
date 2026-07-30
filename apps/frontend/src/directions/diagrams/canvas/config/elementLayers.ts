// Подмодуль diagrams: Задаёт производный порядок рендера frame, связей и контентных нод.

import type { CSSProperties } from 'react';
import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

export const FRAME_Z_INDEX = 0;
export const EDGE_Z_INDEX = 10_000;
export const CONTENT_NODE_Z_INDEX = 20_000;
// React Flow складывает z-index связи и связанных нод, поэтому overlay нужен отдельный верхний band.
export const EDGE_OVERLAY_Z_INDEX = 1_000_000;
export const DIAGRAM_CANVAS_LAYER_STYLE = {
  '--atlas-edge-overlay-z-index': EDGE_OVERLAY_Z_INDEX,
} as CSSProperties;

const layerOrder = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

// Z-index производный и не сохраняется: layerOrder действует только внутри band,
// поэтому frame всегда остаётся фоном для связей, а контентные ноды — над ними.
export const withElementLayers = (
  nodes: CanvasFlowNode[],
): CanvasFlowNode[] =>
  nodes.map((node, index) => ({
    ...node,
    zIndex:
      (node.type === 'frameNode' ? FRAME_Z_INDEX : CONTENT_NODE_Z_INDEX) +
      layerOrder(node.data.layerOrder, index),
    draggable: node.data.locked ? false : node.draggable,
    connectable: node.data.locked ? false : node.connectable,
  })) as CanvasFlowNode[];

export const withEdgeLayers = (
  edges: CanvasFlowEdge[],
  nodes: CanvasFlowNode[],
): CanvasFlowEdge[] => {
  const hiddenNodeIds = new Set(
    nodes.filter((node) => node.hidden).map((node) => node.id),
  );
  return edges.map((edge, index) => ({
    ...edge,
    zIndex: EDGE_Z_INDEX + layerOrder(edge.data?.layerOrder, index),
    hidden:
      edge.hidden ||
      hiddenNodeIds.has(edge.source) ||
      hiddenNodeIds.has(edge.target),
  }));
};
