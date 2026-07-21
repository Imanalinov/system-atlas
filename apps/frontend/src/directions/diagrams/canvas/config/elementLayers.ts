// Подмодуль diagrams: Задаёт производный порядок рендера frame, связей и контентных нод.

import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

export const FRAME_Z_INDEX = 0;
export const EDGE_Z_INDEX = 1;
export const CONTENT_NODE_Z_INDEX = 2;

// Z-index не является частью канона и не сохраняется: полноценный пользовательский
// порядок слоёв появится отдельно, а здесь frame всегда остаётся фоном для связей.
export const withElementLayers = (
  nodes: CanvasFlowNode[],
): CanvasFlowNode[] =>
  nodes.map((node) => ({
    ...node,
    zIndex:
      node.type === 'frameNode' ? FRAME_Z_INDEX : CONTENT_NODE_Z_INDEX,
  })) as CanvasFlowNode[];
