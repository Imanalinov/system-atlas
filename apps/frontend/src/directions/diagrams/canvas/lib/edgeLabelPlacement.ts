// Подмодуль diagrams: Проверяет безопасное размещение подписи связи рядом с конечными блоками.

import type { CanvasEdgePoint } from '@/directions/diagrams/core/model/editor';
import type { NodeRect } from '@/directions/diagrams/canvas/lib/floatingEdge';

// Минимальный визуальный зазор между подписью и блоком в экранных пикселях.
export const EDGE_LABEL_NODE_GAP_PX = 4;

type EdgeLabelSize = {
  width: number;
  height: number;
};

export const isEdgeLabelClearOfNodes = ({
  center,
  sizePx,
  zoom,
  nodes,
  gapPx = EDGE_LABEL_NODE_GAP_PX,
}: {
  center: CanvasEdgePoint;
  sizePx: EdgeLabelSize;
  zoom: number;
  nodes: Array<NodeRect | null>;
  gapPx?: number;
}): boolean => {
  const safeZoom = zoom > 0 ? zoom : 1;
  const halfWidth = sizePx.width / safeZoom / 2;
  const halfHeight = sizePx.height / safeZoom / 2;
  const gap = gapPx / safeZoom;
  const labelRect = {
    left: center.x - halfWidth - gap,
    right: center.x + halfWidth + gap,
    top: center.y - halfHeight - gap,
    bottom: center.y + halfHeight + gap,
  };

  return nodes.every((node) => {
    if (!node) {
      return true;
    }
    return !(
      labelRect.left < node.x + node.width &&
      labelRect.right > node.x &&
      labelRect.top < node.y + node.height &&
      labelRect.bottom > node.y
    );
  });
};
