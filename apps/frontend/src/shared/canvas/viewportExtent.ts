// Рассчитывает конечную область навигации canvas вокруг текущего содержимого.

import type { CoordinateExtent, Node } from '@xyflow/react';

export const VIEWPORT_EXTENT_PADDING = 1_200;

type NodeSize = {
  height: number;
  width: number;
};

const nodeSize = (node: Node): NodeSize => ({
  height: node.height ?? node.measured?.height ?? node.initialHeight ?? 0,
  width: node.width ?? node.measured?.width ?? node.initialWidth ?? 0,
});

const absoluteNodePosition = (
  node: Node,
  nodesById: ReadonlyMap<string, Node>,
  resolvedPositions: Map<string, { x: number; y: number }>,
  resolvingIds: Set<string>,
): { x: number; y: number } => {
  const resolved = resolvedPositions.get(node.id);
  if (resolved) {
    return resolved;
  }

  if (!node.parentId || resolvingIds.has(node.id)) {
    return node.position;
  }

  const parent = nodesById.get(node.parentId);
  if (!parent) {
    return node.position;
  }

  resolvingIds.add(node.id);
  const parentPosition = absoluteNodePosition(
    parent,
    nodesById,
    resolvedPositions,
    resolvingIds,
  );
  resolvingIds.delete(node.id);

  const position = {
    x: parentPosition.x + node.position.x,
    y: parentPosition.y + node.position.y,
  };
  resolvedPositions.set(node.id, position);
  return position;
};

export const getViewportExtent = (
  nodes: readonly Node[],
  padding = VIEWPORT_EXTENT_PADDING,
): CoordinateExtent => {
  if (nodes.length === 0) {
    return [
      [-padding, -padding],
      [padding, padding],
    ];
  }

  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const resolvedPositions = new Map<string, { x: number; y: number }>();
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  nodes.forEach((node) => {
    const position = absoluteNodePosition(
      node,
      nodesById,
      resolvedPositions,
      new Set(),
    );
    const size = nodeSize(node);
    const origin = node.origin ?? [0, 0];
    const left = position.x - size.width * origin[0];
    const top = position.y - size.height * origin[1];

    minX = Math.min(minX, left);
    minY = Math.min(minY, top);
    maxX = Math.max(maxX, left + size.width);
    maxY = Math.max(maxY, top + size.height);
  });

  return [
    [minX - padding, minY - padding],
    [maxX + padding, maxY + padding],
  ];
};
