// Создаёт и клонирует canvas-ноды без обращения к состоянию редактора.

import { STICKY_DEFAULT_SIZE } from '@/directions/diagrams/canvas/components/nodes/StickyNode';
import {
  DEFAULT_FRAME_COLOR,
  FRAME_DEFAULT_HEIGHT,
  FRAME_DEFAULT_WIDTH,
} from '@/directions/diagrams/core/model/diagramMetadata';
import { DEFAULT_STICKY_COLOR } from '@/directions/diagrams/canvas/config/stickyColors';
import { newElementId } from '@/directions/diagrams/core/lib/id';
import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

const nodeSize = (node: CanvasFlowNode) => ({
  width: node.width ?? node.measured?.width ?? 0,
  height: node.height ?? node.measured?.height ?? 0,
});

const absolutePosition = (
  node: CanvasFlowNode,
  nodesById: Map<string, CanvasFlowNode>,
): { x: number; y: number } => {
  if (!node.parentId) return node.position;
  const parent = nodesById.get(node.parentId);
  if (!parent) return node.position;
  const parentPosition = absolutePosition(parent, nodesById);
  return {
    x: parentPosition.x + node.position.x,
    y: parentPosition.y + node.position.y,
  };
};

const withoutParent = (
  node: CanvasFlowNode,
  position: { x: number; y: number },
): CanvasFlowNode => {
  const next = { ...node, position, zIndex: undefined };
  delete next.parentId;
  delete next.extent;
  return next;
};

// После drag помещает обычную ноду в самый маленький frame под её центром либо извлекает наружу.
export function reparentNodeInFrames(
  nodes: CanvasFlowNode[],
  nodeId: string,
): CanvasFlowNode[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const dragged = nodesById.get(nodeId);
  if (!dragged || dragged.type === 'frameNode') return nodes;

  const draggedAbsolute = absolutePosition(dragged, nodesById);
  const draggedSize = nodeSize(dragged);
  const center = {
    x: draggedAbsolute.x + draggedSize.width / 2,
    y: draggedAbsolute.y + draggedSize.height / 2,
  };

  const target = nodes
    .filter((node) => node.type === 'frameNode')
    .filter((frame) => {
      const position = absolutePosition(frame, nodesById);
      const size = nodeSize(frame);
      return (
        center.x >= position.x &&
        center.x <= position.x + size.width &&
        center.y >= position.y &&
        center.y <= position.y + size.height
      );
    })
    .sort((left, right) => {
      const leftSize = nodeSize(left);
      const rightSize = nodeSize(right);
      return (
        leftSize.width * leftSize.height - rightSize.width * rightSize.height
      );
    })[0];

  if (target?.id === dragged.parentId) return nodes;

  const nextDragged = target
    ? {
        ...dragged,
        parentId: target.id,
        position: {
          x: draggedAbsolute.x - target.position.x,
          y: draggedAbsolute.y - target.position.y,
        },
        zIndex: 1,
      }
    : withoutParent(dragged, draggedAbsolute);

  return nodes
    .map((node) => (node.id === nodeId ? nextDragged : node))
    .sort((left, right) => {
      if (left.type === 'frameNode' && right.type !== 'frameNode') return -1;
      if (right.type === 'frameNode' && left.type !== 'frameNode') return 1;
      return 0;
    }) as CanvasFlowNode[];
}

// Удаление frame не удаляет его содержимое: дочерние ноды сохраняют абсолютные координаты.
export function removeNodesPreservingFrameChildren(
  nodes: CanvasFlowNode[],
  nodeIds: Set<string>,
): CanvasFlowNode[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  return nodes
    .filter((node) => !nodeIds.has(node.id))
    .map((node) =>
      node.parentId && nodeIds.has(node.parentId)
        ? withoutParent(node, absolutePosition(node, nodesById))
        : node,
    );
}

export function buildPlacedNode(
  tool: 'text' | 'sticky' | 'frame',
  position: { x: number; y: number },
): CanvasFlowNode {
  if (tool === 'frame') {
    return {
      id: newElementId(),
      type: 'frameNode',
      position: {
        x: position.x - FRAME_DEFAULT_WIDTH / 2,
        y: position.y - FRAME_DEFAULT_HEIGHT / 2,
      },
      width: FRAME_DEFAULT_WIDTH,
      height: FRAME_DEFAULT_HEIGHT,
      data: {
        title: 'Frame',
        color: DEFAULT_FRAME_COLOR,
        layout: 'free',
      },
      selected: true,
    };
  }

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
    case 'frameNode':
      return {
        ...withoutParent(base as CanvasFlowNode, base.position),
        type: 'frameNode',
        data: { ...node.data },
      };
    case 'shapeNode':
      return { ...base, type: 'shapeNode', data: { ...node.data } };
  }
}
