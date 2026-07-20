// Создаёт и клонирует canvas-ноды без обращения к состоянию редактора.

import { STICKY_DEFAULT_SIZE } from '@/directions/diagrams/canvas/components/nodes/StickyNode';
import { DEFAULT_STICKY_COLOR } from '@/directions/diagrams/canvas/config/stickyColors';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

export function buildPlacedNode(
  tool: 'text' | 'sticky',
  position: { x: number; y: number },
): CanvasFlowNode {
  if (tool === 'sticky') {
    return {
      id: newElementId(),
      type: 'stickyNode',
      position,
      width: STICKY_DEFAULT_SIZE,
      height: STICKY_DEFAULT_SIZE,
      data: { text: '', color: DEFAULT_STICKY_COLOR },
      selected: true,
    };
  }

  return {
    id: newElementId(),
    type: 'textNode',
    position,
    data: { text: '' },
    selected: true,
  };
}

export function cloneNode(node: CanvasFlowNode, id: string): CanvasFlowNode {
  const base = {
    ...node,
    id,
    position: { x: node.position.x + 32, y: node.position.y + 32 },
    selected: true,
  };

  switch (node.type) {
    case 'diagramNode':
      return {
        ...base,
        type: 'diagramNode',
        data: {
          ...node.data,
          fields: { ...(node.data.fields ?? {}) },
        },
      };
    case 'textNode':
      return { ...base, type: 'textNode', data: { ...node.data } };
    case 'stickyNode':
      return { ...base, type: 'stickyNode', data: { ...node.data } };
    case 'shapeNode':
      return { ...base, type: 'shapeNode', data: { ...node.data } };
  }
}
