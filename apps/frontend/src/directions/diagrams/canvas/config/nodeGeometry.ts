// Подмодуль diagrams: Единые ограничения размеров canvas-элементов для resizer и Properties.

import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

export const BLOCK_MIN_WIDTH = 160;
export const BLOCK_MIN_HEIGHT = 52;
export const STICKY_MIN_SIZE = 120;
export const FRAME_MIN_WIDTH = 280;
export const FRAME_MIN_HEIGHT = 180;
export const SHAPE_MIN_SIZE = 48;

export type NodeGeometryPatch = {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
};

export const nodeMinimumSize = (
  node: CanvasFlowNode,
): { width: number; height: number } | null => {
  switch (node.type) {
    case 'diagramNode':
      return { width: BLOCK_MIN_WIDTH, height: BLOCK_MIN_HEIGHT };
    case 'stickyNode':
      return { width: STICKY_MIN_SIZE, height: STICKY_MIN_SIZE };
    case 'frameNode':
      return { width: FRAME_MIN_WIDTH, height: FRAME_MIN_HEIGHT };
    case 'shapeNode':
      return { width: SHAPE_MIN_SIZE, height: SHAPE_MIN_SIZE };
    case 'textNode':
      return null;
  }
};

export const patchNodeGeometry = (
  node: CanvasFlowNode,
  patch: NodeGeometryPatch,
): CanvasFlowNode => {
  const minimum = nodeMinimumSize(node);
  const x =
    typeof patch.x === 'number' && Number.isFinite(patch.x)
      ? Math.round(patch.x)
      : node.position.x;
  const y =
    typeof patch.y === 'number' && Number.isFinite(patch.y)
      ? Math.round(patch.y)
      : node.position.y;
  const next = {
    ...node,
    position: { x, y },
  };

  if (!minimum) {
    return next;
  }
  return {
    ...next,
    width:
      typeof patch.width === 'number' && Number.isFinite(patch.width)
        ? Math.max(minimum.width, Math.round(patch.width))
        : node.width,
    height:
      typeof patch.height === 'number' && Number.isFinite(patch.height)
        ? Math.max(minimum.height, Math.round(patch.height))
        : node.height,
  };
};
