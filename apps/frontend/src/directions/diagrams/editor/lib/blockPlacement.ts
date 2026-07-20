// Подмодуль diagrams: Отвечает за позиционирование нового пресетного блока около центра видимой области canvas.

import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

export const DEFAULT_BLOCK_WIDTH = 160;
export const DEFAULT_BLOCK_HEIGHT = 52;

const CASCADE_OFFSET_PX = { x: 24, y: 18 };

type FlowPoint = {
  x: number;
  y: number;
};

const hasNodeAtPosition = (
  nodes: CanvasFlowNode[],
  position: FlowPoint,
  tolerance: number,
) =>
  nodes.some(
    (node) =>
      Math.abs(node.position.x - position.x) < tolerance &&
      Math.abs(node.position.y - position.y) < tolerance,
  );

export const getBlockPositionNearViewportCenter = (
  center: FlowPoint,
  nodes: CanvasFlowNode[],
  zoom: number,
): FlowPoint => {
  const basePosition = {
    x: center.x - DEFAULT_BLOCK_WIDTH / 2,
    y: center.y - DEFAULT_BLOCK_HEIGHT / 2,
  };
  const safeZoom = zoom > 0 ? zoom : 1;
  const offset = {
    x: CASCADE_OFFSET_PX.x / safeZoom,
    y: CASCADE_OFFSET_PX.y / safeZoom,
  };
  const tolerance = 1 / safeZoom;

  for (let index = 0; index <= nodes.length; index += 1) {
    const candidate = {
      x: basePosition.x + offset.x * index,
      y: basePosition.y + offset.y * index,
    };
    if (!hasNodeAtPosition(nodes, candidate, tolerance)) {
      return candidate;
    }
  }

  return basePosition;
};
