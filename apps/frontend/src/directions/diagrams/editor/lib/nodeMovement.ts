// Подмодуль diagrams: Чистая геометрия keyboard-nudge без двойного движения выбранных parent/child нод.

import type { CanvasFlowNode } from '@/directions/diagrams/core/model/editor';

const hasSelectedAncestor = (
  node: CanvasFlowNode,
  selectedIds: Set<string>,
  nodesById: Map<string, CanvasFlowNode>,
): boolean => {
  if (!node.parentId) return false;
  if (selectedIds.has(node.parentId)) return true;
  const parent = nodesById.get(node.parentId);
  return parent
    ? hasSelectedAncestor(parent, selectedIds, nodesById)
    : false;
};

export const movableSelectedNodeIds = (
  nodes: CanvasFlowNode[],
  selectedNodeIds: string[],
) => {
  const selectedIds = new Set(selectedNodeIds);
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  return nodes
    .filter(
      (node) =>
        selectedIds.has(node.id) &&
        !hasSelectedAncestor(node, selectedIds, nodesById),
    )
    .map((node) => node.id);
};

export function nudgeNodes(
  nodes: CanvasFlowNode[],
  selectedNodeIds: string[],
  delta: { x: number; y: number },
): CanvasFlowNode[] {
  const movableIds = new Set(movableSelectedNodeIds(nodes, selectedNodeIds));
  if (movableIds.size === 0) return nodes;
  return nodes.map((node) =>
    movableIds.has(node.id)
      ? {
          ...node,
          position: {
            x: node.position.x + delta.x,
            y: node.position.y + delta.y,
          },
        }
      : node,
  );
}
