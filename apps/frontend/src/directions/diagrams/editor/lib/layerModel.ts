// Подмодуль diagrams: Чистая модель Layers — сортировка, reorder и каскадные visibility/lock.

import type {
  CanvasFlowEdge,
  CanvasFlowNode,
} from '@/directions/diagrams/core/model/editor';

const orderOf = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback;

export const sortNodesForLayers = (nodes: CanvasFlowNode[]) =>
  nodes
    .map((node, index) => ({ node, order: orderOf(node.data.layerOrder, index) }))
    .sort((left, right) => right.order - left.order)
    .map(({ node }) => node);

export const sortEdgesForLayers = (edges: CanvasFlowEdge[]) =>
  edges
    .map((edge, index) => ({ edge, order: orderOf(edge.data?.layerOrder, index) }))
    .sort((left, right) => right.order - left.order)
    .map(({ edge }) => edge);

export type LayerDropPosition = 'before' | 'after';

const moveAt = <T extends { id: string }>(
  items: T[],
  draggedId: string,
  targetId: string,
  position: LayerDropPosition,
) => {
  if (draggedId === targetId) return items;
  const draggedIndex = items.findIndex((item) => item.id === draggedId);
  const targetIndex = items.findIndex((item) => item.id === targetId);
  if (draggedIndex < 0 || targetIndex < 0) return items;
  const next = [...items];
  const [dragged] = next.splice(draggedIndex, 1);
  const nextTargetIndex = next.findIndex((item) => item.id === targetId);
  next.splice(nextTargetIndex + (position === 'after' ? 1 : 0), 0, dragged);
  return next;
};

export const reorderNodeLayers = (
  nodes: CanvasFlowNode[],
  draggedId: string,
  targetId: string,
  position: LayerDropPosition = 'before',
): CanvasFlowNode[] => {
  const dragged = nodes.find((node) => node.id === draggedId);
  const target = nodes.find((node) => node.id === targetId);
  if (!dragged || !target || dragged.parentId !== target.parentId) return nodes;

  const siblings = sortNodesForLayers(
    nodes.filter((node) => node.parentId === dragged.parentId),
  );
  const reordered = moveAt(siblings, draggedId, targetId, position);
  if (reordered === siblings) return nodes;
  const orders = new Map(
    reordered.map((node, index) => [node.id, reordered.length - index]),
  );
  return nodes.map((node) =>
    orders.has(node.id)
      ? {
          ...node,
          data: { ...node.data, layerOrder: orders.get(node.id) },
        }
      : node,
  ) as CanvasFlowNode[];
};

export const reorderEdgeLayers = (
  edges: CanvasFlowEdge[],
  draggedId: string,
  targetId: string,
  position: LayerDropPosition = 'before',
): CanvasFlowEdge[] => {
  const reordered = moveAt(
    sortEdgesForLayers(edges),
    draggedId,
    targetId,
    position,
  );
  const orders = new Map(
    reordered.map((edge, index) => [edge.id, reordered.length - index]),
  );
  return edges.map((edge) => ({
    ...edge,
    data: { ...edge.data, layerOrder: orders.get(edge.id) },
  }));
};

const nodeAndDescendantIds = (nodes: CanvasFlowNode[], nodeId: string) => {
  const ids = new Set([nodeId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const node of nodes) {
      if (node.parentId && ids.has(node.parentId) && !ids.has(node.id)) {
        ids.add(node.id);
        changed = true;
      }
    }
  }
  return ids;
};

export const setNodeLayersHidden = (
  nodes: CanvasFlowNode[],
  nodeId: string,
  hidden: boolean,
): CanvasFlowNode[] => {
  const ids = nodeAndDescendantIds(nodes, nodeId);
  return nodes.map((node) =>
    ids.has(node.id) ? { ...node, hidden, selected: hidden ? false : node.selected } : node,
  ) as CanvasFlowNode[];
};

export const setNodeLayersLocked = (
  nodes: CanvasFlowNode[],
  nodeId: string,
  locked: boolean,
): CanvasFlowNode[] => {
  const ids = nodeAndDescendantIds(nodes, nodeId);
  return nodes.map((node) =>
    ids.has(node.id)
      ? {
          ...node,
          draggable: !locked,
          connectable: !locked,
          data: { ...node.data, locked },
        }
      : node,
  ) as CanvasFlowNode[];
};

export const nodeLayerLabel = (node: CanvasFlowNode) => {
  switch (node.type) {
    case 'diagramNode':
      return node.data.title;
    case 'frameNode':
      return node.data.title;
    case 'textNode':
    case 'stickyNode':
      return node.data.text.trim().split('\n')[0] ?? '';
    case 'shapeNode':
      return node.data.shape;
  }
};
